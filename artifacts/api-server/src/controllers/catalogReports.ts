import type { Request, Response } from "express";
import { Types } from "mongoose";
import {
  CatalogReport,
  Product,
  Shop,
  User,
  CATALOG_REPORT_REASONS,
  CATALOG_REPORT_STATUSES,
  type CatalogReportReason,
  type CatalogReportStatus,
  type CatalogReportTargetType,
} from "@workspace/db";
import { sendCatalogReportNotification } from "../lib/report-email";

function pageNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : fallback;
}

function serializeReport(
  report: any,
  targetName: string,
  shopName: string | null,
) {
  const populatedReporter =
    report.reporterId &&
    typeof report.reporterId === "object" &&
    "_id" in report.reporterId;
  return {
    id: String(report._id),
    reporterId: String(
      populatedReporter ? report.reporterId._id : report.reporterId,
    ),
    reporterName: populatedReporter ? report.reporterId.name ?? null : null,
    targetType: report.targetType as CatalogReportTargetType,
    targetId: String(report.targetId),
    targetName,
    shopName,
    reason: report.reason as CatalogReportReason,
    message: report.message ?? null,
    status: report.status as CatalogReportStatus,
    notificationStatus: report.notificationStatus,
    notificationSentAt: report.notificationSentAt
      ? new Date(report.notificationSentAt).toISOString()
      : null,
    createdAt: new Date(report.createdAt).toISOString(),
    updatedAt: new Date(report.updatedAt).toISOString(),
  };
}

async function resolveTargetNames(reports: any[]) {
  const products = reports.filter((report) => report.targetType === "product");
  const shops = reports.filter((report) => report.targetType === "shop");
  const [productDocs, shopDocs] = await Promise.all([
    Product.find({ _id: { $in: products.map((report) => report.targetId) } })
      .select("name shop")
      .lean(),
    Shop.find({ _id: { $in: shops.map((report) => report.targetId) } })
      .select("name")
      .lean(),
  ]);
  const relatedShopIds = productDocs.map((product) => product.shop);
  const relatedShops = await Shop.find({ _id: { $in: relatedShopIds } })
    .select("name")
    .lean();
  const productById = new Map(productDocs.map((product) => [String(product._id), product]));
  const shopById = new Map(
    [...shopDocs, ...relatedShops].map((shop) => [String(shop._id), shop]),
  );

  return reports.map((report) => {
    if (report.targetType === "shop") {
      const shop = shopById.get(String(report.targetId));
      return serializeReport(report, shop?.name ?? "Deleted shop", null);
    }
    const product = productById.get(String(report.targetId));
    const shop = product ? shopById.get(String(product.shop)) : null;
    return serializeReport(
      report,
      product?.name ?? "Deleted product",
      shop?.name ?? null,
    );
  });
}

export const catalogReportsController = {
  create: async (req: Request, res: Response): Promise<void> => {
    const body = req.body ?? {};
    const targetType = body.targetType;
    const targetId = body.targetId;
    const reason = body.reason;
    const rawMessage = body.message;
    if (
      (targetType !== "product" && targetType !== "shop") ||
      typeof targetId !== "string" ||
      !Types.ObjectId.isValid(targetId) ||
      !CATALOG_REPORT_REASONS.includes(reason) ||
      (rawMessage !== undefined &&
        rawMessage !== null &&
        (typeof rawMessage !== "string" || rawMessage.length > 1000))
    ) {
      res.status(400).json({ error: "Invalid report target, reason, or message" });
      return;
    }
    if (targetType === "shop" && reason === "age_check_needed") {
      res.status(400).json({ error: "Age-check reports apply to products only" });
      return;
    }

    let targetName: string;
    let shopName: string | null = null;
    if (targetType === "product") {
      const product = await Product.findOne({
        _id: targetId,
        deletedAt: null,
      })
        .select("name shop")
        .lean();
      if (!product) {
        res.status(404).json({ error: "Product not found" });
        return;
      }
      targetName = product.name;
      const shop = await Shop.findById(product.shop).select("name").lean();
      shopName = shop?.name ?? null;
    } else {
      const shop = await Shop.findById(targetId).select("name").lean();
      if (!shop) {
        res.status(404).json({ error: "Shop not found" });
        return;
      }
      targetName = shop.name;
    }

    const reporter = await User.findById(req.userId).select("name").lean();
    await CatalogReport.init();
    let report;
    try {
      report = await CatalogReport.create({
        reporterId: new Types.ObjectId(req.userId),
        targetType,
        targetId: new Types.ObjectId(targetId),
        reason,
        message:
          typeof rawMessage === "string" && rawMessage.trim()
            ? rawMessage.trim()
            : null,
      });
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        res.status(409).json({ error: "This account already reported this item and category" });
        return;
      }
      throw error;
    }

    const notification = await sendCatalogReportNotification({
      id: String(report._id),
      reporterId: req.userId,
      targetType,
      targetId,
      targetName,
      shopName,
      reason,
      message: report.message ?? null,
    });
    try {
      await CatalogReport.updateOne(
        { _id: report._id },
        {
          $set: {
            notificationStatus: notification.status,
            ...(notification.status === "sent"
              ? { notificationSentAt: new Date() }
              : {}),
          },
        },
      );
    } catch (error) {
      req.log.error(
        { reportId: String(report._id), errorName: error instanceof Error ? error.name : "unknown" },
        "Could not record report email status",
      );
    }
    if (notification.status === "not_configured") {
      req.log.warn(
        { reportId: String(report._id) },
        "Report saved; SMTP notification is not configured",
      );
    } else if (notification.status === "failed") {
      req.log.error(
        {
          reportId: String(report._id),
          smtpErrorCode: notification.errorCode ?? "smtp_error",
        },
        "Report saved; SMTP notification failed",
      );
    }

    const saved = await CatalogReport.findById(report._id).lean();
    res.status(201).json(
      serializeReport(
        { ...saved, reporterId: { _id: req.userId, name: reporter?.name ?? null } },
        targetName,
        shopName,
      ),
    );
  },

  listAdmin: async (req: Request, res: Response): Promise<void> => {
    const rawStatus = req.query.status;
    const rawTargetType = req.query.targetType;
    if (
      (rawStatus !== undefined &&
        (typeof rawStatus !== "string" ||
          !CATALOG_REPORT_STATUSES.includes(rawStatus as CatalogReportStatus))) ||
      (rawTargetType !== undefined &&
        rawTargetType !== "product" &&
        rawTargetType !== "shop")
    ) {
      res.status(400).json({ error: "Invalid report filter" });
      return;
    }
    const page = pageNumber(req.query.page, 1);
    const pageSize = Math.min(100, pageNumber(req.query.pageSize, 25));
    const filter: {
      status?: CatalogReportStatus;
      targetType?: CatalogReportTargetType;
    } = {};
    if (rawStatus) filter.status = rawStatus as CatalogReportStatus;
    if (rawTargetType) filter.targetType = rawTargetType as CatalogReportTargetType;
    const [reports, total] = await Promise.all([
      CatalogReport.find(filter)
        .populate("reporterId", "name")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      CatalogReport.countDocuments(filter),
    ]);
    res.json({
      items: await resolveTargetNames(reports),
      page,
      pageSize,
      total,
    });
  },

  updateStatus: async (req: Request, res: Response): Promise<void> => {
    const reportId = String(req.params.reportId ?? "");
    const status = req.body?.status;
    if (
      !Types.ObjectId.isValid(reportId) ||
      typeof status !== "string" ||
      !["reviewing", "resolved", "dismissed"].includes(status)
    ) {
      res.status(400).json({ error: "Invalid report id or status" });
      return;
    }
    const report = await CatalogReport.findByIdAndUpdate(
      reportId,
      { $set: { status } },
      { new: true, runValidators: true },
    )
      .populate("reporterId", "name")
      .lean();
    if (!report) {
      res.status(404).json({ error: "Report not found" });
      return;
    }
    const [item] = await resolveTargetNames([report]);
    res.json(item);
  },
};

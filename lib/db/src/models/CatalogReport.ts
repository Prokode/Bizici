import { Schema, model, models, type InferSchemaType, type Model, Types } from "mongoose";

export const CATALOG_REPORT_TARGET_TYPES = ["product", "shop"] as const;
export type CatalogReportTargetType = (typeof CATALOG_REPORT_TARGET_TYPES)[number];

export const CATALOG_REPORT_REASONS = [
  "misleading",
  "inappropriate",
  "age_check_needed",
] as const;
export type CatalogReportReason = (typeof CATALOG_REPORT_REASONS)[number];

export const CATALOG_REPORT_STATUSES = [
  "new",
  "reviewing",
  "resolved",
  "dismissed",
] as const;
export type CatalogReportStatus = (typeof CATALOG_REPORT_STATUSES)[number];

export const CATALOG_REPORT_NOTIFICATION_STATUSES = [
  "not_configured",
  "sent",
  "failed",
] as const;
export type CatalogReportNotificationStatus =
  (typeof CATALOG_REPORT_NOTIFICATION_STATUSES)[number];

const CatalogReportSchema = new Schema(
  {
    reporterId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    targetType: {
      type: String,
      enum: CATALOG_REPORT_TARGET_TYPES,
      required: true,
    },
    targetId: { type: Schema.Types.ObjectId, required: true, index: true },
    reason: { type: String, enum: CATALOG_REPORT_REASONS, required: true },
    message: { type: String, default: null, maxlength: 1000 },
    status: {
      type: String,
      enum: CATALOG_REPORT_STATUSES,
      default: "new",
      index: true,
    },
    notificationStatus: {
      type: String,
      enum: CATALOG_REPORT_NOTIFICATION_STATUSES,
      default: "not_configured",
    },
    notificationSentAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// One account can raise each target/category combination only once.
CatalogReportSchema.index(
  { reporterId: 1, targetType: 1, targetId: 1, reason: 1 },
  { unique: true },
);
CatalogReportSchema.index({ status: 1, createdAt: -1 });

export type CatalogReportDoc = InferSchemaType<typeof CatalogReportSchema> & {
  _id: Types.ObjectId;
};

export const CatalogReport: Model<CatalogReportDoc> =
  (models.CatalogReport as Model<CatalogReportDoc>) ||
  model<CatalogReportDoc>("CatalogReport", CatalogReportSchema);

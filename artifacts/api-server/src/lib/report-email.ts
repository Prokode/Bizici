import nodemailer from "nodemailer";

export type ReportNotificationStatus = "not_configured" | "sent" | "failed";

export async function sendCatalogReportNotification(report: {
  id: string;
  reporterId: string;
  targetType: "product" | "shop";
  targetId: string;
  targetName: string;
  shopName: string | null;
  reason: string;
  message: string | null;
}): Promise<{ status: ReportNotificationStatus; errorCode?: string }> {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT);
  const username = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM?.trim();
  const recipient = process.env.ADMIN_REPORT_EMAIL?.trim();

  if (
    !host ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !username ||
    !password ||
    !from ||
    !recipient
  ) {
    return { status: "not_configured" };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user: username, pass: password },
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 10_000,
    });
    await transporter.sendMail({
      from,
      to: recipient,
      subject: "New NearBuy catalog report",
      text: [
        "A new catalog report was submitted.",
        `Report: ${report.id}`,
        `Target: ${report.targetType} ${report.targetId}`,
        `Name: ${report.targetName}`,
        `Shop: ${report.shopName ?? "Not applicable"}`,
        `Reason: ${report.reason}`,
        `Reporter: ${report.reporterId}`,
        `Message: ${report.message ?? "(none)"}`,
      ].join("\n"),
    });
    return { status: "sent" };
  } catch (error) {
    const coded = error as { code?: unknown; responseCode?: unknown };
    const errorCode =
      typeof coded?.code === "string"
        ? coded.code.slice(0, 64)
        : typeof coded?.responseCode === "number"
          ? `smtp_${coded.responseCode}`
          : "smtp_error";
    return { status: "failed", errorCode };
  }
}

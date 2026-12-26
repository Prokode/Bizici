import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, CircleHelp, Clock3, RefreshCw, ShieldAlert, Store, Tag } from "lucide-react";
import { api, type AdminCatalogReport, type AdminCatalogReportPage } from "@/lib/api";
import { PageContainer, PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";

type StatusFilter = "all" | AdminCatalogReport["status"];
type TargetFilter = "all" | AdminCatalogReport["targetType"];
type EditableStatus = Exclude<AdminCatalogReport["status"], "new">;

const PAGE_SIZE = 25;

function dateLabel(value: string, locale: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

export default function ReportsPage() {
  const { t, i18n } = useTranslation();
  const { admin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const locale = i18n.language === "en" ? "en-US" : "fr-FR";
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [targetType, setTargetType] = useState<TargetFilter>("all");
  const canChangeStatus = admin?.role === "admin" || admin?.role === "super_admin";

  const queryKey = ["admin-reports", page, status, targetType];
  const reports = useQuery({
    queryKey,
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (status !== "all") params.set("status", status);
      if (targetType !== "all") params.set("targetType", targetType);
      return api.get<AdminCatalogReportPage>(`/api/admin/reports?${params.toString()}`);
    },
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: EditableStatus }) =>
      api.patch<AdminCatalogReport>(`/api/admin/reports/${id}`, { status: nextStatus }),
    onSuccess: () => {
      toast({ title: t("reports.updated") });
      queryClient.invalidateQueries({ queryKey: ["admin-reports"] });
    },
    onError: (error: Error) => {
      toast({
        title: t("reports.updateFailed"),
        description: error.message || t("reports.unknownError"),
        variant: "destructive",
      });
    },
  });

  const totalPages = reports.data
    ? Math.max(1, Math.ceil(reports.data.total / reports.data.pageSize))
    : 1;

  const setStatusFilter = (value: StatusFilter) => {
    setStatus(value);
    setPage(1);
  };
  const setTargetFilter = (value: TargetFilter) => {
    setTargetType(value);
    setPage(1);
  };

  return (
    <PageContainer>
      <PageHeader title={t("reports.title")} description={t("reports.description")} />

      <section className="mb-5 flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F7EAE2] text-[#A34D34]">
            <ShieldAlert className="size-5" />
          </div>
          <div>
            <p className="font-semibold">{t("reports.workflowTitle")}</p>
            <p className="mt-0.5 max-w-xl text-sm text-muted-foreground">{t("reports.workflowDescription")}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 rounded-xl bg-muted/70 px-3 py-2 text-sm">
          <CircleHelp className="size-4 text-muted-foreground" />
          <span className="text-muted-foreground">{t("reports.permissionNote")}</span>
        </div>
      </section>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" aria-label={t("reports.filters")}>
          <label className="sr-only" htmlFor="report-status-filter">{t("reports.status")}</label>
          <select
            id="report-status-filter"
            className="h-10 min-w-40 border border-input bg-card px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
            value={status}
            onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
            data-testid="select-report-status"
          >
            {(["all", "new", "reviewing", "resolved", "dismissed"] as const).map((value) => (
              <option key={value} value={value}>{t(`reports.statuses.${value}`)}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="report-target-filter">{t("reports.target")}</label>
          <select
            id="report-target-filter"
            className="h-10 min-w-40 border border-input bg-card px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
            value={targetType}
            onChange={(event) => setTargetFilter(event.target.value as TargetFilter)}
            data-testid="select-report-target"
          >
            {(["all", "product", "shop"] as const).map((value) => (
              <option key={value} value={value}>{t(`reports.targets.${value}`)}</option>
            ))}
          </select>
        </div>
        {reports.data ? (
          <p className="text-sm text-muted-foreground" data-testid="text-report-total">
            {t("reports.totalReports", { count: reports.data.total })}
          </p>
        ) : null}
      </div>

      {reports.isLoading ? (
        <div className="space-y-3" aria-label={t("reports.loading")} data-testid="reports-loading">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-40 animate-pulse rounded-2xl border bg-card p-5">
              <div className="h-4 w-44 rounded bg-muted" />
              <div className="mt-4 h-3 w-2/3 rounded bg-muted" />
              <div className="mt-3 h-3 w-1/3 rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : reports.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-card px-6 py-12 text-center" data-testid="reports-error">
          <AlertTriangle className="mx-auto size-8 text-destructive" />
          <h2 className="mt-3 font-semibold">{t("reports.loadError")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{(reports.error as Error).message}</p>
          <Button className="mt-4" variant="outline" onClick={() => void reports.refetch()} data-testid="button-retry-reports">
            <RefreshCw className="mr-2 size-4" />{t("reports.retry")}
          </Button>
        </div>
      ) : reports.data?.items.length ? (
        <div className="space-y-3" data-testid="reports-list">
          {reports.data.items.map((report) => {
            const TargetIcon = report.targetType === "shop" ? Store : Tag;
            return (
              <article
                key={report.id}
                className="overflow-hidden rounded-2xl border bg-card shadow-sm transition-shadow hover:shadow-md"
                data-testid={`report-card-${report.id}`}
              >
                <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${report.status === "new" ? "bg-[#F9E9E1] text-[#97452E]" : report.status === "reviewing" ? "bg-[#F6F0D9] text-[#79641C]" : report.status === "resolved" ? "bg-[#E5F0E6] text-[#356847]" : "bg-muted text-muted-foreground"}`} data-testid={`status-report-${report.id}`}>
                        <span className="size-1.5 rounded-full bg-current" />
                        {t(`reports.statuses.${report.status}`)}
                      </span>
                      <span className="text-xs text-muted-foreground">#{report.id}</span>
                    </div>
                    <div className="mt-3 flex items-start gap-3">
                      <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground/70">
                        <TargetIcon className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate font-semibold leading-snug" data-testid={`text-report-target-${report.id}`}>{report.targetName}</h2>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {t(`reports.targets.${report.targetType}`)}
                          {report.shopName ? <><span className="mx-1.5">/</span>{report.shopName}</> : null}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                      <div>
                        <span className="text-muted-foreground">{t("reports.reason")}: </span>
                        <span className="font-medium">{t(`reports.reasons.${report.reason}`)}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">{t("reports.reporter")}: </span>
                        <span className="font-medium">{report.reporterName || t("reports.anonymous")}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Clock3 className="size-3.5" />
                        <span>{dateLabel(report.createdAt, locale)}</span>
                      </div>
                      <div className="text-muted-foreground">
                        {t("reports.notification")}: <span className="font-medium text-foreground">{t(`reports.notifications.${report.notificationStatus}`)}</span>
                        {report.notificationSentAt ? <span className="ml-1">· {dateLabel(report.notificationSentAt, locale)}</span> : null}
                      </div>
                    </div>
                    {report.message ? (
                      <div className="mt-4 rounded-xl bg-muted/65 px-3.5 py-3 text-sm leading-relaxed">
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("reports.message")}</p>
                        <p className="whitespace-pre-wrap break-words">{report.message}</p>
                      </div>
                    ) : null}
                  </div>
                  {canChangeStatus ? (
                    <div className="flex flex-wrap gap-2 lg:max-w-[190px] lg:flex-col lg:items-stretch">
                      {report.status === "new" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={updateStatus.isPending}
                          onClick={() => updateStatus.mutate({ id: report.id, nextStatus: "reviewing" })}
                          data-testid={`button-review-report-${report.id}`}
                        >
                          <Clock3 className="mr-1.5 size-4" />{t("reports.actions.review")}
                        </Button>
                      ) : null}
                      {report.status !== "resolved" ? (
                        <Button
                          size="sm"
                          disabled={updateStatus.isPending}
                          onClick={() => updateStatus.mutate({ id: report.id, nextStatus: "resolved" })}
                          data-testid={`button-resolve-report-${report.id}`}
                        >
                          <Check className="mr-1.5 size-4" />{t("reports.actions.resolve")}
                        </Button>
                      ) : null}
                      {report.status !== "dismissed" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground"
                          disabled={updateStatus.isPending}
                          onClick={() => updateStatus.mutate({ id: report.id, nextStatus: "dismissed" })}
                          data-testid={`button-dismiss-report-${report.id}`}
                        >
                          {t("reports.actions.dismiss")}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed bg-card px-6 py-14 text-center" data-testid="reports-empty">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[#E9F0E7] text-[#356847]">
            <Check className="size-6" />
          </div>
          <h2 className="mt-4 font-semibold">{t("reports.emptyTitle")}</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{t("reports.emptyDescription")}</p>
        </div>
      )}

      {reports.data && reports.data.total > 0 ? (
        <div className="mt-5 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {t("common.rangeOf", {
              from: (reports.data.page - 1) * reports.data.pageSize + 1,
              to: Math.min(reports.data.page * reports.data.pageSize, reports.data.total),
              total: reports.data.total,
            })}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1 || reports.isFetching} onClick={() => setPage((value) => Math.max(1, value - 1))} data-testid="button-reports-previous">
              <ArrowLeft className="mr-1.5 size-4" />{t("common.previous")}
            </Button>
            <span className="min-w-24 text-center text-sm text-muted-foreground" data-testid="text-reports-page">
              {t("common.page", { page: reports.data.page, total: totalPages })}
            </span>
            <Button variant="outline" size="sm" disabled={page >= totalPages || reports.isFetching} onClick={() => setPage((value) => Math.min(totalPages, value + 1))} data-testid="button-reports-next">
              {t("common.next")}<ArrowRight className="ml-1.5 size-4" />
            </Button>
          </div>
        </div>
      ) : null}
    </PageContainer>
  );
}

import { Button, Card, Empty, Space, Tag, Typography } from "@arco-design/web-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ErrorReport } from "../../../shared/support";
import { useNavigationStore } from "../../app/navigation-store";
import { useT } from "../../app/i18n";
import { ActionBar, ActionButton } from "../../components/ActionBar";
import { PageHeader } from "../../components/PageHeader";
import { ReportCard } from "./ReportCard";
import { notify, syncNotices, useSupport } from "./state";
import "./support.css";

function useReportFeedMotion(tab: string, reports: ErrorReport[]) {
  const [motion, setMotion] = useState<{
    active: boolean;
    known: Set<string>;
    entering: Set<string>;
  }>(() => ({ active: false, known: new Set(), entering: new Set() }));

  const ids = reports.map((r) => r.id);
  const reducedMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (tab !== "错误反馈") {
    if (motion.active) {
      setMotion({ active: false, known: new Set(), entering: new Set() });
    }
  } else if (!motion.active) {
    setMotion({ active: true, known: new Set(ids), entering: new Set() });
  } else {
    const added = ids.filter((id) => !motion.known.has(id));
    if (added.length) {
      setMotion({
        active: true,
        known: new Set(ids),
        entering: reducedMotion ? new Set() : new Set([...motion.entering, ...added]),
      });
    }
  }

  const finishEntering = useCallback((id: string) => {
    setMotion((prev) => {
      if (!prev.entering.has(id)) return prev;
      const next = new Set(prev.entering);
      next.delete(id);
      return { ...prev, entering: next };
    });
  }, []);

  useEffect(() => {
    if (!motion.entering.size) return;
    const timer = window.setTimeout(() => {
      setMotion((prev) => (prev.entering.size ? { ...prev, entering: new Set() } : prev));
    }, 360);
    return () => window.clearTimeout(timer);
  }, [motion.entering]);

  return { entering: motion.entering, finishEntering };
}

export function SupportCenter() {
  const t = useT();
  const tab = useNavigationStore((state) => state.supportTab);
  const { notices, reports, syncing } = useSupport();
  const { entering, finishEntering } = useReportFeedMotion(tab, reports);
  const pendingFocusRef = useRef(false);
  const knownFocusRef = useRef<Set<string> | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);

  useEffect(() => {
    if (tab !== "错误反馈") return;
    const ids = reports.filter((r) => !r.seen).map((r) => r.id);
    if (ids.length) void window.desk.supportSeen(ids).catch(() => notify(t("support.error.markSeen")));
  }, [tab, reports, t]);

  useLayoutEffect(() => {
    if (tab !== "错误反馈") {
      knownFocusRef.current = null;
      pendingFocusRef.current = false;
      setFocusId(null);
      return;
    }
    const prev = knownFocusRef.current;
    const currentIds = new Set(reports.map((r) => r.id));
    if (prev && pendingFocusRef.current) {
      const target = reports.find((r) => !prev.has(r.id) && r.kind === "使用问题");
      if (target) {
        pendingFocusRef.current = false;
        setFocusId(target.id);
      }
    }
    knownFocusRef.current = currentIds;
  }, [tab, reports]);

  const clearFocusId = useCallback(() => setFocusId(null), []);

  const unread = notices.filter((n) => n.unread);
  const pageTitle = tab === "通知" ? t("support.page.noticesTitle") : t("support.page.reportsTitle");
  const headerExtra = tab === "错误反馈" ? (
    <ActionButton
      variant="primary"
      onClick={() => {
        pendingFocusRef.current = true;
        void window.desk.supportNew().catch(() => {
          pendingFocusRef.current = false;
          notify(t("support.error.createDraft"));
        });
      }}
    >
      {t("support.action.reportIssue")}
    </ActionButton>
  ) : (
    <ActionBar
      left={unread.length ? <ActionButton onClick={() => void window.desk.supportRead(unread.map((n) => n.id)).catch(() => notify(t("support.error.markRead")))}>{t("support.action.markAllRead")}</ActionButton> : undefined}
      right={<ActionButton variant="primary" onClick={() => void syncNotices()} loading={syncing} disabled={syncing}>{syncing ? t("support.action.refreshing") : t("support.action.refresh")}</ActionButton>}
    />
  );

  return (
    <div className="page-layout">
      <main>
        <PageHeader title={pageTitle} extra={headerExtra} />
        <div className="subpage-panel" role="region" aria-label={pageTitle}>
          {tab === "通知" ? (
            <>
              {!notices.length && <Empty description={t("support.empty.notices")} />}
              {notices.map((n) => (
                <Card
                  key={n.id}
                  size="small"
                  className="support-card"
                  title={
                    <Space size={8}>
                      <Typography.Title heading={5} style={{ margin: 0 }}>{n.title}</Typography.Title>
                      {n.unread && <Tag color="arcoblue" size="small">{t("support.tag.unread")}</Tag>}
                    </Space>
                  }
                  extra={<time dateTime={n.published} style={{ fontSize: 12, color: "var(--color-text-3)" }}>{new Date(n.published).toLocaleString()}</time>}
                >
                  <Typography.Paragraph style={{ marginBottom: n.unread ? 8 : 0 }}>{n.body}</Typography.Paragraph>
                  {n.unread && (
                    <Button size="small" onClick={() => void window.desk.supportRead([n.id]).catch(() => notify(t("support.error.markRead")))}>
                      {t("support.action.markRead")}
                    </Button>
                  )}
                </Card>
              ))}
            </>
          ) : reports.length ? (
            <div className="support-reports">
              {reports.map((r) => (
                <div
                  key={r.id}
                  className="support-card-slot"
                  data-entering={entering.has(r.id) ? "true" : undefined}
                  onAnimationEnd={(e) => {
                    if (e.target === e.currentTarget && e.animationName === "support-card-slot-enter") {
                      finishEntering(r.id);
                    }
                  }}
                >
                  <div className="support-card-slot-inner">
                    <div className="support-card-frame">
                      <ReportCard report={r} autoFocus={focusId === r.id} onFocused={clearFocusId} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty description={t("support.empty.reports")} />
          )}
        </div>
      </main>
    </div>
  );
}

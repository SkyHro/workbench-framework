import { Card, Collapse, Input, Space, Tag, Typography } from "@arco-design/web-react";
import { useLayoutEffect, useRef, useState } from "react";
import { issueRepo, issueText, type ErrorReport } from "../../../shared/support";
import { useT } from "../../app/i18n";
import { ActionBar, ActionButton } from "../../components/ActionBar";
import { reportError } from "./error-reporter";
import { loadSupport } from "./state";

export function ReportCard({
  report,
  autoFocus,
  onFocused,
}: {
  report: ErrorReport;
  autoFocus?: boolean;
  onFocused?: () => void;
}) {
  const t = useT();
  const [note, setNote] = useState(report.note ?? "");
  const missing = report.kind === "使用问题" && !note.trim();
  const [busy, setBusy] = useState(false);
  const labelRef = useRef<HTMLLabelElement>(null);

  useLayoutEffect(() => {
    if (!autoFocus) return;
    labelRef.current?.querySelector("textarea")?.focus({ preventScroll: true });
    onFocused?.();
  }, [autoFocus, onFocused]);

  async function submit(mode: "browser" | "create") {
    setBusy(true);
    try {
      await window.desk.supportIssue(report.id, mode, note);
      await loadSupport();
    } catch {
      reportError("support.issue", t("support.report.githubFail"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      size="small"
      className="support-card"
      title={<Typography.Title heading={5} style={{ margin: 0 }}>{report.kind}</Typography.Title>}
      extra={<time dateTime={report.occurred} style={{ fontSize: 12, color: "var(--color-text-3)" }}>{new Date(report.occurred).toLocaleString()}</time>}
    >
      <Space direction="vertical" size={10} style={{ width: "100%" }}>
        {!report.issue && (
          <label ref={labelRef} style={{ display: "grid", gap: 4, fontSize: 13 }}>
            <span>{t("support.report.reproSteps")}{report.kind !== "使用问题" && t("support.report.optional")}</span>
            <Input.TextArea
              name="reproduction"
              autoComplete="off"
              value={note}
              maxLength={500}
              rows={2}
              onBlur={() => {
                if (note !== (report.note ?? "")) {
                  void window.desk.supportNote(report.id, note).catch(() => reportError("support.note", t("support.report.saveDraftFail")));
                }
              }}
              onChange={setNote}
            />
          </label>
        )}
        <Collapse bordered={false}>
          <Collapse.Item header={t("support.report.viewPayload")} name="payload">
            <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 12 }}>{issueText({ ...report, note }).body}</pre>
          </Collapse.Item>
        </Collapse>
        {!report.issue && (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t("support.report.submitTarget", { repo: issueRepo })}
          </Typography.Text>
        )}
        <ActionBar
          left={!report.issue ? <ActionButton disabled={busy || missing} onClick={() => void submit("browser")}>{t("support.report.openBrowser")}</ActionButton> : undefined}
          right={
            <ActionButton variant="primary" disabled={busy || missing} onClick={() => void submit("create")}>
              {report.issue ? t("support.report.viewIssue", { number: report.issue }) : busy ? t("common.processing") : t("support.report.submitIssue")}
            </ActionButton>
          }
        />
        {report.draft && !report.issue && (
          <Tag color="arcoblue" style={{ alignSelf: "flex-start" }}>
            {t("support.report.draftOpened")}
          </Tag>
        )}
      </Space>
    </Card>
  );
}

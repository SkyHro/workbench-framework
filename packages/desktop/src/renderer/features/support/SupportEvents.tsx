import { Message } from "@arco-design/web-react";
import { useEffect } from "react";
import { loadSupport, syncNotices, useSupport } from "./state";

export function SupportEvents() {
  const toast = useSupport((s) => s.toast);
  useEffect(() => {
    const off = window.desk.onSupportChanged?.(() => void loadSupport());
    void loadSupport();
    void syncNotices();
    const timer = window.setInterval(syncNotices, 5 * 60_000);
    function capture(event: ErrorEvent | PromiseRejectionEvent) {
      const error = "reason" in event ? event.reason : event.error;
      const stack = error instanceof Error ? error.stack : undefined;
      void window.desk.supportCapture?.(event.type === "error" ? "error" : "unhandledrejection", stack).catch(() => {});
    }
    window.addEventListener("error", capture);
    window.addEventListener("unhandledrejection", capture);
    return () => {
      off?.();
      clearInterval(timer);
      window.removeEventListener("error", capture);
      window.removeEventListener("unhandledrejection", capture);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    Message.info({
      id: "support-toast",
      content: toast.text,
      className: "support-toast",
      closable: true,
      duration: 6500,
      onClose: () => useSupport.setState({ toast: null }),
    });
    const timer = setTimeout(() => {
      Message.clear();
      useSupport.setState({ toast: null });
    }, 6500);
    return () => {
      clearTimeout(timer);
    };
  }, [toast]);

  return null;
}

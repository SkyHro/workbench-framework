import { Typography } from "@arco-design/web-react";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: ReactNode;
  tags?: ReactNode;
  extra?: ReactNode;
  className?: string;
}

/**
 * 桌面工作台主页面统一标题栏接缝。
 * 保证各页面主标题的字号、字重、外边距、安全避让与下方间距一致。
 */
export function PageHeader({ title, tags, extra, className }: PageHeaderProps) {
  const rootClass = className ? `subpage-title-bar page-header ${className}` : "subpage-title-bar page-header";
  return (
    <div className={rootClass}>
      <div className="page-title">
        <Typography.Title heading={3} style={{ margin: 0 }}>
          {title}
        </Typography.Title>
        {tags}
      </div>
      {extra && <div className="page-header-extra">{extra}</div>}
    </div>
  );
}

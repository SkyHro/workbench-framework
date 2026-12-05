import { Button, type ButtonProps } from "@arco-design/web-react";
import { forwardRef, type ReactNode } from "react";
import { type ButtonVariant } from "./action-bar-model";

export type { ButtonVariant };

export interface ActionButtonProps extends Omit<ButtonProps, "type" | "status"> {
  variant?: ButtonVariant;
  htmlType?: ButtonProps["htmlType"];
  type?: "button" | "submit" | "reset";
}

/** ArcoDesign native button wrapper mapping workbench semantic variants. */
export const ActionButton = forwardRef<unknown, ActionButtonProps>(function ActionButton(
  {
    variant = "secondary",
    type = "button",
    htmlType,
    children,
    ...rest
  },
  ref,
) {
  return (
    <Button
      ref={ref as never}
      htmlType={htmlType ?? type}
      type={variant === "primary" ? "primary" : "secondary"}
      status={variant === "danger" ? "danger" : undefined}
      {...rest}
    >
      {children}
    </Button>
  );
});

export interface ActionBarProps {
  left?: ReactNode;
  status?: ReactNode;
  right?: ReactNode;
  className?: string;
  asFooter?: boolean;
  "aria-label"?: string;
}

/** Unified horizontal action bar using flex gap alignment. */
export function ActionBar({
  left,
  status,
  right,
  className,
  asFooter = false,
  "aria-label": ariaLabel,
}: ActionBarProps) {
  const Tag = asFooter ? "footer" : "div";
  const cls = className ? `ui-action-bar ${className}` : "ui-action-bar";
  return (
    <Tag className={cls} aria-label={ariaLabel}>
      {left ? <div className="ui-action-left">{left}</div> : null}
      {status !== undefined && status !== null && status !== false ? (
        <div className="ui-action-status">{status}</div>
      ) : null}
      {right ? <div className="ui-action-right">{right}</div> : null}
    </Tag>
  );
}

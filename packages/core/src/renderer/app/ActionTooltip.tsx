import { Tooltip, type MenuProps, type TooltipProps } from "@arco-design/web-react";
import { useRef, useState, type MouseEventHandler, type PropsWithChildren } from "react";

type HoverTriggerProps = NonNullable<TooltipProps["triggerProps"]> & {
  onMouseEnter?: MouseEventHandler<HTMLElement>;
  onMouseLeave?: MouseEventHandler<HTMLElement>;
};

export const COLLAPSED_MENU_TOOLTIP_PROPS: NonNullable<MenuProps["tooltipProps"]> = {
  triggerProps: { clickToClose: true },
};

/** 悬浮提示封装：点击后立即关闭，即使触发元素随后变为禁用态导致 DOM 重挂也不在移出前重开。 */
export function ActionTooltip({
  triggerProps,
  onVisibleChange,
  popupVisible,
  children,
  ...props
}: PropsWithChildren<TooltipProps>) {
  const [open, setOpen] = useState(false);
  const hoveredRef = useRef(false);
  const suppressedRef = useRef(false);
  const controlled = popupVisible !== undefined;
  const incoming = triggerProps as HoverTriggerProps | undefined;

  const mergedTriggerProps: HoverTriggerProps = {
    ...incoming,
    clickToClose: true,
    onMouseEnter: (event) => {
      hoveredRef.current = true;
      incoming?.onMouseEnter?.(event);
    },
    onMouseLeave: (event) => {
      hoveredRef.current = false;
      suppressedRef.current = false;
      incoming?.onMouseLeave?.(event);
    },
    onClick: (event) => {
      if (hoveredRef.current) suppressedRef.current = true;
      if (!controlled) setOpen(false);
      onVisibleChange?.(false);
      incoming?.onClick?.(event);
    },
  };

  return (
    <Tooltip
      {...props}
      popupVisible={controlled ? popupVisible : open}
      onVisibleChange={(next) => {
        if (next && suppressedRef.current) return;
        if (!controlled) setOpen(next);
        onVisibleChange?.(next);
      }}
      triggerProps={mergedTriggerProps as TooltipProps["triggerProps"]}
    >
      {children}
    </Tooltip>
  );
}

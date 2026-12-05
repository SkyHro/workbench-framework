import { Select as ArcoSelect, Typography } from "@arco-design/web-react";
import type { SelectHandle } from "@arco-design/web-react/es/Select/interface";
import { type ReactElement, useEffect, useRef } from "react";
import { shouldPreventLabelClick, type SelectOption } from "./select-model";
import { useT } from "../app/i18n";

export type { SelectOption };

export interface SelectProps<Value extends string = string> {
  value: Value;
  options: readonly SelectOption<Value>[];
  onChange: (value: Value) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
  "aria-label"?: string;
}

/** Native ArcoDesign Select wrapper preserving searchable & description fields. */
export function Select<Value extends string = string>({
  value,
  options,
  onChange,
  searchable = false,
  searchPlaceholder,
  placeholder,
  disabled = false,
  autoFocus = false,
  className,
  "aria-label": ariaLabel,
}: SelectProps<Value>) {
  const tr = useT();
  const effectivePlaceholder = placeholder ?? tr("common.selectPlaceholder");
  const hasDescriptions = options.some((opt) => Boolean(opt.description));
  const hostRef = useRef<HTMLDivElement>(null);
  const selectRef = useRef<SelectHandle>(null);

  useEffect(() => {
    if (autoFocus) selectRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    const combo = hostRef.current?.querySelector<HTMLElement>('[role="combobox"]');
    if (!combo) return;
    const labelText = ariaLabel ?? hostRef.current?.closest("label")?.querySelector("span")?.textContent?.trim();
    if (labelText) combo.setAttribute("aria-label", labelText);
    else combo.removeAttribute("aria-label");
    combo.setAttribute("data-value", value);
  }, [ariaLabel, value]);

  useEffect(() => {
    const label = hostRef.current?.closest("label");
    if (!label) return;
    const onLabelClick = (event: MouseEvent) => {
      // Prevent <label> from re-synthesizing a duplicate click onto Arco's hidden <input> inside the combobox.
      if (shouldPreventLabelClick(hostRef.current, event.target) || !(event.target instanceof HTMLInputElement)) {
        event.preventDefault();
      }
    };
    label.addEventListener("click", onLabelClick, true);
    return () => label.removeEventListener("click", onLabelClick, true);
  }, []);

  return (
    <div ref={hostRef} className={className ? `arco-select-host ${className}` : "arco-select-host"}>
      <ArcoSelect
        ref={selectRef}
        style={{ width: "100%" }}
        value={value}
        placeholder={searchPlaceholder && searchable ? `${effectivePlaceholder} (${searchPlaceholder})` : effectivePlaceholder}
        disabled={disabled}
        showSearch={searchable}
        aria-label={ariaLabel}
        virtualListProps={hasDescriptions ? { isStaticItemHeight: false } : undefined}
        filterOption={(inputValue, option) => {
          const optVal = (option as ReactElement<{ value?: string }>).props?.value;
          const item = options.find((o) => String(o.value) === String(optVal));
          if (!item) return true;
          const kw = inputValue.trim().toLowerCase();
          if (!kw) return true;
          return [item.label, item.description ?? "", ...(item.keywords ?? [])]
            .join(" ")
            .toLowerCase()
            .includes(kw);
        }}
        onChange={(next) => onChange(next as Value)}
        renderFormat={(option) => {
          const item = options.find((o) => String(o.value) === String(option?.value ?? value));
          return item?.label ?? option?.children ?? effectivePlaceholder;
        }}
      >
        {options.map((opt) => (
          <ArcoSelect.Option key={opt.value} value={opt.value} disabled={opt.disabled}>
            <div style={{ display: "flex", flexDirection: "column", gap: 2, width: "100%", minWidth: 0, lineHeight: 1.35 }}>
              <span style={{ whiteSpace: "normal", overflowWrap: "anywhere" }}>{opt.label}</span>
              {opt.description && (
                <Typography.Text type="secondary" style={{ fontSize: 12, whiteSpace: "normal", overflowWrap: "anywhere" }}>
                  {opt.description}
                </Typography.Text>
              )}
            </div>
          </ArcoSelect.Option>
        ))}
      </ArcoSelect>
    </div>
  );
}

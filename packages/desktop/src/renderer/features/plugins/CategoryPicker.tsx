import { Button, Empty, Input, List, Popover, Space, Tag } from "@arco-design/web-react";
import type { RefInputType } from "@arco-design/web-react/es/Input/interface";
import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "../../app/i18n";
import { filterCategories, type RankedCategory } from "./categories";
import "./category-picker.css";
import { kinds, type MarketCategory, type PluginKind } from "./PluginIdentity";

interface CategoryPickerProps {
  ordered: readonly RankedCategory<PluginKind>[];
  totalCount: number;
  selected: MarketCategory;
  onSelect: (category: MarketCategory) => void;
}

export function CategoryPicker({ ordered, totalCount, selected, onSelect }: CategoryPickerProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<RefInputType>(null);
  const options = filterCategories(ordered, totalCount, query, t("plugins.filters.allLabel"));

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  function choose(kind: MarketCategory, restoreFocus = false) {
    onSelect(kind);
    setOpen(false);
    if (restoreFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  }

  return (
    <Popover
      trigger="click"
      position="bl"
      popupVisible={open}
      onVisibleChange={(next) => {
        setOpen(next);
        if (next) setQuery("");
      }}
      content={
        <div role="dialog" className="category-picker-popover" aria-label={t("plugins.picker.dialogAria")} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Input
            ref={inputRef}
            allowClear
            size="small"
            role="combobox"
            prefix={<Search size={13} />}
            aria-label={t("plugins.picker.searchAria")}
            placeholder={t("plugins.picker.searchPlaceholder")}
            value={query}
            onChange={setQuery}
            onKeyDown={(e) => {
              if (e.key === "Enter" && options.length) {
                e.preventDefault();
                choose(options[0].kind, true);
              } else if (e.key === "Escape") {
                e.preventDefault();
                setOpen(false);
                requestAnimationFrame(() => triggerRef.current?.focus());
              }
            }}
          />
          {options.length ? (
            <List
              size="small"
              bordered={false}
              style={{ maxHeight: 260, overflowY: "auto" }}
              dataSource={options}
              render={(option) => {
                const Icon = option.kind === "all" ? null : kinds[option.kind].Icon;
                const isSelected = option.kind === selected;
                return (
                  <List.Item
                    key={option.kind}
                    role="option"
                    className="category-picker-option"
                    aria-selected={isSelected}
                    data-empty={option.count === 0 ? "true" : undefined}
                    style={{ padding: "6px 8px", cursor: "pointer" }}
                    onClick={() => choose(option.kind)}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                      <Space size={6}>
                        {Icon ? <Icon size={14} /> : <Check size={14} style={{ opacity: isSelected ? 1 : 0 }} />}
                        <span className="category-picker-label">{option.label}</span>
                      </Space>
                      <Tag size="small">{option.count}</Tag>
                    </div>
                  </List.Item>
                );
              }}
            />
          ) : (
            <Empty description={t("plugins.picker.empty")} />
          )}
        </div>
      }
    >
      <Button ref={triggerRef as never} size="small" type="secondary" className="category-picker-trigger" aria-expanded={open}>
        <Space size={4}>
          <span>{t("plugins.picker.trigger")}</span>
          <ChevronDown size={13} />
        </Space>
      </Button>
    </Popover>
  );
}

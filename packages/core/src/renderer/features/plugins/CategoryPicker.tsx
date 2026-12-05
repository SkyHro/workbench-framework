import { Button, Empty, Input, List, Popover, Space } from "@arco-design/web-react";
import type { RefInputType } from "@arco-design/web-react/es/Input/interface";
import { ChevronDown, LayoutGrid, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "../../app/i18n";
import { filterCategories, type RankedCategory } from "./categories";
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
        <div role="dialog" className="category-picker-popover" aria-label={t("plugins.picker.dialogAria")}>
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
              split={false}
              style={{ maxHeight: 260, overflowY: "auto" }}
              dataSource={options}
              render={(option) => {
                const Icon = option.kind === "all" ? LayoutGrid : kinds[option.kind].Icon;
                const isSelected = option.kind === selected;
                return (
                  <List.Item
                    key={option.kind}
                    role="option"
                    className="category-picker-option"
                    aria-selected={isSelected}
                    data-empty={option.count === 0 ? "true" : undefined}
                    onClick={() => choose(option.kind)}
                  >
                    <div className="category-picker-row">
                      <Space size={8}>
                        <Icon size={14} />
                        <span className="category-picker-label">{option.label}</span>
                      </Space>
                      <span className="market-filter-count">{option.count}</span>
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
      <Button
        ref={triggerRef as never}
        size="small"
        type={open ? "secondary" : "text"}
        className="market-filter-chip category-picker-trigger"
        aria-expanded={open}
      >
        <span>{t("plugins.picker.trigger")}</span>
        <ChevronDown size={13} />
      </Button>
    </Popover>
  );
}

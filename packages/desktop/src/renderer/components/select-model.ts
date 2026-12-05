export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  keywords?: readonly string[];
  disabled?: boolean;
}

/** Filters select options case-insensitively across label, description, value, and keywords. */
export function filterSelectOptions<T extends string>(
  options: readonly SelectOption<T>[],
  query: string,
): SelectOption<T>[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...options];
  return options.filter((option) => {
    const haystack = [
      option.label,
      option.description ?? "",
      option.value,
      ...(option.keywords ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}

/** Moves the active option index forward or backward, wrapping and skipping disabled options. */
export function moveOptionIndex<T extends string>(
  options: readonly SelectOption<T>[],
  currentIndex: number,
  delta: 1 | -1,
): number {
  const count = options.length;
  if (!count) return -1;
  const start = currentIndex >= 0 && currentIndex < count
    ? currentIndex
    : delta > 0 ? -1 : 0;
  for (let step = 1; step <= count; step++) {
    const candidate = (start + delta * step + count * step) % count;
    if (!options[candidate]?.disabled) return candidate;
  }
  return -1;
}

/** Finds the next enabled option matching a typed prefix after `currentIndex`, wrapping around. */
export function findTypeaheadIndex<T extends string>(
  options: readonly SelectOption<T>[],
  query: string,
  currentIndex: number,
): number {
  const needle = query.trim().toLowerCase();
  const count = options.length;
  if (!needle || !count) return -1;
  const start = currentIndex >= 0 && currentIndex < count ? currentIndex : -1;
  for (let offset = 1; offset < count + (start === -1 ? 1 : 0); offset++) {
    const candidate = (start + offset) % count;
    const option = options[candidate];
    if (option && !option.disabled && option.label.toLowerCase().startsWith(needle)) {
      return candidate;
    }
  }
  return -1;
}

/** Computes the popover width aligned strictly to the trigger width within viewport padding. */
export function computeSelectWidth(triggerWidth: number, viewportWidth: number, margin = 16): number {
  if (triggerWidth <= 0 || viewportWidth <= margin) return Math.max(0, triggerWidth);
  return Math.min(triggerWidth, viewportWidth - margin);
}

/** Finds the first or last enabled option index in a list. */
export function edgeOptionIndex<T extends string>(options: readonly SelectOption<T>[], fromEnd: boolean): number {
  if (!fromEnd) return options.findIndex((o) => !o.disabled);
  for (let i = options.length - 1; i >= 0; i--) {
    if (!options[i].disabled) return i;
  }
  return -1;
}

/** Extracts text from an enclosing <label> excluding the trigger element and secondary <small> hints. */
export function readWrappingLabelText(trigger: HTMLElement | null): string | undefined {
  const label = trigger?.closest("label");
  if (!label || !trigger) return undefined;
  const parts: string[] = [];
  for (const child of label.childNodes) {
    if (child === trigger || (child instanceof Element && (child.contains(trigger) || child.tagName === "SMALL"))) continue;
    const text = child.textContent?.trim();
    if (text) parts.push(text);
  }
  return parts.join(" ") || undefined;
}

/** Returns true when a click inside a wrapping <label> occurred outside the dropdown trigger button. */
export function shouldPreventLabelClick(
  trigger: { contains(target: Node | null): boolean } | null,
  target: unknown,
): boolean {
  if (!trigger || !target) return true;
  return !trigger.contains(target as Node);
}

/** Prevents an enclosing <label> from synthesizing a trigger click when clicking label text. */
export function bindLabelTriggerGuard(trigger: HTMLElement | null): (() => void) | undefined {
  const label = trigger?.closest("label");
  if (!label || !trigger) return undefined;
  const handle = (event: MouseEvent) => {
    if (shouldPreventLabelClick(trigger, event.target)) event.preventDefault();
  };
  label.addEventListener("click", handle, true);
  return () => label.removeEventListener("click", handle, true);
}

export interface ListScrollMetrics {
  listClientHeight: number;
  listScrollTop: number;
  itemOffsetTop: number;
  itemOffsetHeight: number;
}

/** Computes the target scrollTop to center an option on open or reveal it on keyboard move. */
export function computeListScrollTop(metrics: ListScrollMetrics, mode: "center" | "nearest"): number {
  const { listClientHeight, listScrollTop, itemOffsetTop, itemOffsetHeight } = metrics;
  if (listClientHeight <= 0) return 0;
  if (mode === "center") {
    return Math.max(0, Math.round(itemOffsetTop - (listClientHeight - itemOffsetHeight) / 2));
  }
  if (itemOffsetTop < listScrollTop) return Math.max(0, itemOffsetTop);
  const itemBottom = itemOffsetTop + itemOffsetHeight;
  if (itemBottom > listScrollTop + listClientHeight) {
    return Math.max(0, itemBottom - listClientHeight);
  }
  return listScrollTop;
}

/** Scrolls an option element into view within its scrollable listbox container without scrolling the page. */
export function revealOptionInList(list: HTMLElement | null, index: number, mode: "center" | "nearest"): void {
  if (!list || index < 0 || index >= list.children.length) return;
  const item = list.children[index] as HTMLElement | undefined;
  if (!item) return;
  list.scrollTop = computeListScrollTop(
    {
      listClientHeight: list.clientHeight,
      listScrollTop: list.scrollTop,
      itemOffsetTop: item.offsetTop,
      itemOffsetHeight: item.offsetHeight,
    },
    mode,
  );
}

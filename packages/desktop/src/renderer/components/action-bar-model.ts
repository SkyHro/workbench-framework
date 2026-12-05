export type ButtonVariant = "secondary" | "danger" | "primary";

export interface ActionPartition<T extends { variant?: ButtonVariant }> {
  left: T[];
  right: T[];
}

export interface SketchPaths {
  fillPath: string;
  strokes: readonly string[];
}

const OUTLINE_FILL =
  "M10 3 C34 1.5, 72 2.4, 91 3.4 C97 4.2, 98.5 11, 98.2 21 C98 31, 96 36.8, 89 37.5 C64 38.6, 28 38.2, 9 37.2 C2.8 36.4, 1.5 29, 1.8 19 C2 9.5, 4 4, 10 3 Z";

const OUTLINE_SECOND =
  "M12 2.2 C42 3.2, 68 1.2, 90 4 C96.2 5, 97.4 13, 97.6 22 C97.2 32.5, 94.5 36.2, 87 37 C58 37.4, 30 39, 10.5 36.5 C3.5 35.4, 2.4 27, 2.2 18.5 C2.6 8.5, 5.5 2.8, 12 2.2 Z";

const PRIMARY_INK =
  "M7 3.5 C28 1.4, 58 2.8, 92 2.4 C97.5 3.6, 98.6 10, 97.8 20.5 C99 30.2, 96.2 37.5, 90.5 37.4 C63 38.6, 35 37.2, 9.5 38.2 C3.2 37.2, 1.6 30, 2.2 19.5 C1.4 9.5, 3.2 4.2, 7 3.5 Z";

/** Builds class names for a semantic ActionButton. */
export function buttonVariantClass(variant: ButtonVariant = "secondary", extra?: string): string {
  const base = `ui-btn ui-btn-${variant}`;
  return extra ? `${base} ${extra}` : base;
}

/** Splits action items into left (secondary/danger) and right (primary) groups. */
export function partitionActions<T extends { variant?: ButtonVariant }>(
  items: readonly T[],
): ActionPartition<T> {
  const left: T[] = [];
  const right: T[] = [];
  for (const item of items) {
    if (item.variant === "primary") right.push(item);
    else left.push(item);
  }
  return { left, right };
}

/** Returns SVG vector paths for sketch-mode button rendering. */
export function sketchButtonPaths(variant: ButtonVariant = "secondary"): SketchPaths {
  if (variant === "primary") {
    return { fillPath: PRIMARY_INK, strokes: [PRIMARY_INK] };
  }
  return { fillPath: OUTLINE_FILL, strokes: [OUTLINE_FILL, OUTLINE_SECOND] };
}

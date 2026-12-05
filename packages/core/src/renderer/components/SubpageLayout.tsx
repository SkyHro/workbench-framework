import { type ReactNode } from "react";
import { PageHeader } from "./PageHeader";

type Subpage<Name extends string> = { name: Name; label?: string; count?: number };

interface SubpageLayoutProps<Name extends string> {
  group: string;
  items: readonly Subpage<Name>[];
  active: NoInfer<Name>;
  onChange: (name: Name) => void;
  sketch?: boolean;
  orientation?: "horizontal" | "vertical";
  children: ReactNode;
}

export function SubpageLayout<Name extends string>({
  items,
  active,
  children,
}: SubpageLayoutProps<Name>) {
  const title = items.find((item) => item.name === active)?.label ?? active;
  return (
    <div className="page-layout subpage-layout">
      <main>
        <PageHeader title={title} />
        <div className="subpage-panel" role="region" aria-label={title}>
          {children}
        </div>
      </main>
    </div>
  );
}

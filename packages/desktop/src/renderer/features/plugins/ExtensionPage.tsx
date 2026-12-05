import { Empty, Tag } from "@arco-design/web-react";
import { useT } from "../../app/i18n";
import { PageHeader } from "../../components/PageHeader";
import { useCatalog } from "./catalog-store";
import { PluginOutlet } from "./PluginOutlet";

export function ExtensionPage({ targetKey }: { targetKey: string | null }) {
  const t = useT();
  const plugins = useCatalog((state) => state.plugins);
  const [pluginId, contributionId] = (targetKey ?? "").split("::");
  const listing = plugins.find((p) => p.enabled && p.installed?.id === pluginId);
  const contribution = listing?.installed?.kind === "extension"
    ? listing.installed.contributions.find((c) => c.slot === "workbench.page" && c.id === contributionId)
    : undefined;

  return (
    <div className="page-layout">
      <main>
        <PageHeader
          title={contribution?.title ?? t("plugins.extPage.fallbackTitle")}
          tags={
            listing?.installed && (
              <>
                <Tag color="arcoblue" size="small">{listing.manifest.name} · v{listing.installed.version}</Tag>
                <Tag color="green" size="small">{t("plugins.extPage.enabledTag")}</Tag>
              </>
            )
          }
        />
        <div className="subpage-panel" role="region" aria-label={contribution?.title ?? t("plugins.extPage.fallbackTitle")}>
          {listing && contribution ? (
            <PluginOutlet slot="workbench.page" plugins={[listing]} />
          ) : (
            <Empty description={t("plugins.extPage.missing")} />
          )}
        </div>
      </main>
    </div>
  );
}

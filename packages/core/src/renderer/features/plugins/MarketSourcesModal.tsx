import { Button, Input, List, Modal, Space, Switch, Tag, Typography } from "@arco-design/web-react";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { MarketSourceEntry } from "../../../shared/model";
import { desk } from "../../app/bridge";
import { useT } from "../../app/i18n";
import { reportError } from "../support/error-reporter";

interface MarketSourcesModalProps {
  visible: boolean;
  onClose: () => void;
  onChanged: () => void;
}

export function MarketSourcesModal({ visible, onClose, onChanged }: MarketSourcesModalProps) {
  const t = useT();
  const [sources, setSources] = useState<MarketSourceEntry[]>([]);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let live = true;
    desk.marketSources()
      .then((list) => { if (live) setSources(list); })
      .catch((e) => { if (live) reportError("marketplace.sources", e); });
    return () => { live = false; };
  }, [visible]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setBusy(true);
    try {
      const next = await desk.addMarketSource({ name: name.trim(), url: url.trim() });
      setSources(next);
      setName("");
      setUrl("");
      onChanged();
    } catch (err) {
      reportError("marketplace.addSource", err);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(id: string, enabled: boolean) {
    setBusy(true);
    try {
      setSources(await desk.toggleMarketSource(id, enabled));
      onChanged();
    } catch (err) {
      reportError("marketplace.toggleSource", err);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(id: string) {
    setBusy(true);
    try {
      setSources(await desk.removeMarketSource(id));
      onChanged();
    } catch (err) {
      reportError("marketplace.removeSource", err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} onCancel={onClose} footer={null} title={t("plugins.sources.title")} unmountOnExit>
      <div className="stack-14">
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {t("plugins.sources.desc")}
        </Typography.Text>
        <List
          size="small"
          bordered
          dataSource={sources}
          render={(item) => (
            <List.Item
              key={item.id}
              actions={[
                <Switch
                  key="enabled"
                  size="small"
                  checked={item.enabled}
                  disabled={busy}
                  aria-label={t("plugins.sources.toggleAria", { name: item.name })}
                  onChange={(checked) => void handleToggle(item.id, checked)}
                />,
                ...(item.builtin ? [] : [
                  <Button
                    key="remove"
                    type="text"
                    status="danger"
                    size="mini"
                    disabled={busy}
                    aria-label={t("plugins.sources.removeAria", { name: item.name })}
                    icon={<Trash2 size={14} />}
                    onClick={() => void handleRemove(item.id)}
                  />,
                ]),
              ]}
            >
              <List.Item.Meta
                title={
                  <Space size={6}>
                    <span>{item.name}</span>
                    {item.builtin && <Tag size="small" color="arcoblue">{t("plugins.sources.builtinTag")}</Tag>}
                  </Space>
                }
                description={<Typography.Text type="secondary" style={{ fontSize: 12 }}>{item.url}</Typography.Text>}
              />
            </List.Item>
          )}
        />
        <form onSubmit={(e) => void handleAdd(e)} className="stack-8">
          <Input
            placeholder={t("plugins.sources.namePlaceholder")}
            value={name}
            disabled={busy}
            onChange={setName}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <Input
              placeholder={t("plugins.sources.urlPlaceholder")}
              value={url}
              disabled={busy}
              onChange={setUrl}
              style={{ flex: 1 }}
            />
            <Button type="primary" htmlType="submit" loading={busy} disabled={!url.trim()}>
              {t("plugins.sources.add")}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

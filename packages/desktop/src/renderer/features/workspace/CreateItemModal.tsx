import { Input, Modal, Space } from "@arco-design/web-react";
import { useState } from "react";
import { useT } from "../../app/i18n";
import { reportError } from "../support/error-reporter";
import { createWorkspaceItem } from "./workspace-store";

export function CreateItemModal({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated?: (id: string) => void;
}) {
  const t = useT();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const tags = tagsText
        .split(/[,，\s]+/)
        .map((item) => item.trim())
        .filter(Boolean);
      const created = await createWorkspaceItem({
        name: name.trim(),
        category: category.trim() || undefined,
        description: description.trim() || undefined,
        tags,
      });
      setName("");
      setCategory("");
      setTagsText("");
      setDescription("");
      onClose();
      onCreated?.(created.id);
    } catch (error) {
      reportError("workspace.create", error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      visible={visible}
      title={t("workspace.create.title")}
      onCancel={onClose}
      onOk={() => void submit()}
      okButtonProps={{ loading: saving, disabled: !name.trim() }}
      unmountOnExit
    >
      <Space direction="vertical" size={12} style={{ width: "100%" }}>
        <Input
          placeholder={t("workspace.create.namePlaceholder")}
          value={name}
          onChange={setName}
        />
        <Input
          placeholder={t("workspace.create.categoryPlaceholder")}
          value={category}
          onChange={setCategory}
        />
        <Input
          placeholder={t("workspace.create.tagsPlaceholder")}
          value={tagsText}
          onChange={setTagsText}
        />
        <Input.TextArea
          placeholder={t("workspace.create.descPlaceholder")}
          value={description}
          onChange={setDescription}
          autoSize={{ minRows: 3, maxRows: 5 }}
        />
      </Space>
    </Modal>
  );
}

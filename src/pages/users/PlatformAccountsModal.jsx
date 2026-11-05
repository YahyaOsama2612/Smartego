import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Edit2, Plus, Send, Music2 } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Modal from "../../components/common/Modal";
import "./PlatformAccountsModal.css";

const PLATFORM_CONFIG = {
  telegram: {
    title: "Telegram Bots",
    singular: "Telegram Bot",
    endpoint: "telegram-accounts",
    icon: Send,
    fields: [{ key: "api_link", label: "API Link", type: "url" }]
  },
  tiktok: {
    title: "TikTok Accounts",
    singular: "TikTok Account",
    endpoint: "tiktok-accounts",
    icon: Music2,
    fields: [
      { key: "login_link", label: "Login Link", type: "url" },
      { key: "user_name", label: "Username" },
      { key: "password", label: "Password", type: "password" },
      { key: "products_link", label: "Products Link", type: "url" },
      { key: "api_link", label: "API Link", type: "url" }
    ]
  }
};

const getEmptyForm = (fields) =>
  Object.fromEntries(fields.map(({ key }) => [key, ""]));

const getErrorMessage = (err, fallback) =>
  err?.response?.data?.message || err?.message || fallback;

export default function PlatformAccountsModal({ isOpen, onClose, user, platform }) {
  const config = PLATFORM_CONFIG[platform];
  const Icon = config.icon;
  const endpoint = `/admin/users/${user?.id}/${config.endpoint}`;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [editLoading, setEditLoading] = useState(false);
  const [createForm, setCreateForm] = useState(() => getEmptyForm(config.fields));
  const [editForm, setEditForm] = useState(() => getEmptyForm(config.fields));
  const [error, setError] = useState(null);

  const fetchItems = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await axiosClient.get(endpoint);
      const data = res?.data?.data ?? res?.data ?? [];
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err, `Failed to fetch ${config.title.toLowerCase()}`));
    } finally {
      setLoading(false);
    }
  }, [config.title, endpoint, user?.id]);

  useEffect(() => {
    if (!isOpen || !user?.id) return;
    // Loading data in response to opening the modal is an intentional effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchItems();
  }, [isOpen, user?.id, fetchItems]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = Object.fromEntries(
        Object.entries(createForm).filter(([, value]) => value !== "")
      );
      await axiosClient.post(endpoint, payload);
      setCreateForm(getEmptyForm(config.fields));
      setIsCreateOpen(false);
      await fetchItems();
    } catch (err) {
      setError(getErrorMessage(err, `Failed to add ${config.singular.toLowerCase()}`));
    } finally {
      setSaving(false);
    }
  };

  const openEdit = async (item) => {
    setEditingItem(item);
    setError(null);
    setEditForm({
      ...getEmptyForm(config.fields),
      ...Object.fromEntries(config.fields.map(({ key }) => [key, item[key] ?? ""])),
      password: ""
    });
    setEditLoading(true);
    try {
      const res = await axiosClient.get(`${endpoint}/${item.id}`);
      const full = res?.data?.data ?? res?.data ?? item;
      setEditingItem(full);
      setEditForm({
        ...getEmptyForm(config.fields),
        ...Object.fromEntries(config.fields.map(({ key }) => [key, full[key] ?? ""])),
        password: ""
      });
    } catch (err) {
      setError(getErrorMessage(err, `Failed to load ${config.singular.toLowerCase()}`));
    } finally {
      setEditLoading(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    setSaving(true);
    setError(null);
    try {
      const payload = { ...editForm };
      if (!payload.password) delete payload.password;
      await axiosClient.put(`${endpoint}/${editingItem.id}`, payload);
      setEditingItem(null);
      await fetchItems();
    } catch (err) {
      setError(getErrorMessage(err, `Failed to update ${config.singular.toLowerCase()}`));
    } finally {
      setSaving(false);
    }
  };

  const closeCreate = () => {
    setIsCreateOpen(false);
    setCreateForm(getEmptyForm(config.fields));
    setError(null);
  };

  const closeEdit = () => {
    setEditingItem(null);
    setError(null);
  };

  const renderFields = (form, setForm, isEdit = false) =>
    config.fields.map(({ key, label, type = "text" }) => (
      <Input
        key={key}
        label={label}
        name={key}
        type={type}
        value={form[key] ?? ""}
        onChange={(e) => setForm((current) => ({ ...current, [key]: e.target.value }))}
        autoComplete={key === "password" ? "new-password" : undefined}
        placeholder={isEdit && key === "password" ? "Leave blank to keep current password" : undefined}
      />
    ));

  return (
    <>
      <Modal
        isOpen={isOpen && !isCreateOpen && !editingItem}
        onClose={onClose}
        title={user ? `${config.title} for ${user.name || user.email}` : config.title}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>Close</Button>
            <Button variant="primary" icon={Plus} onClick={() => setIsCreateOpen(true)}>Add</Button>
          </>
        }
      >
        <div className="platform-accounts-container">
          {error && <div className="platform-accounts-error" role="alert"><AlertCircle size={16} />{error}</div>}
          {loading ? (
            <div className="platform-accounts-empty">Loading accounts...</div>
          ) : items.length === 0 ? (
            <div className="platform-accounts-empty">
              <Icon size={32} />
              <p>No {config.title.toLowerCase()} linked for this user.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr><th>ID</th><th>Account</th><th>API Link</th><th className="th-actions">Actions</th></tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="table-row">
                      <td>#{item.id}</td>
                      <td>{item.user_name || item.username || item.bot_username || item.name || `#${item.id}`}</td>
                      <td><span className="truncate-text" title={item.api_link}>{item.api_link || "—"}</span></td>
                      <td>
                        <div className="actions-cell">
                          <Button variant="outline" size="sm" title={`Edit ${config.singular}`} onClick={() => openEdit(item)} disabled={saving}>
                            <Edit2 size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={isCreateOpen}
        onClose={closeCreate}
        title={`Add ${config.singular}`}
        footer={
          <>
            <Button variant="secondary" onClick={closeCreate}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate} isLoading={saving}>Add</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="crud-form">
          {error && <div className="platform-accounts-error" role="alert"><AlertCircle size={16} />{error}</div>}
          {renderFields(createForm, setCreateForm)}
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(editingItem)}
        onClose={closeEdit}
        title={`Edit ${config.singular}`}
        footer={
          <>
            <Button variant="secondary" onClick={closeEdit}>Cancel</Button>
            <Button variant="primary" onClick={handleUpdate} isLoading={saving}>Save Changes</Button>
          </>
        }
      >
        <form onSubmit={handleUpdate} className="crud-form">
          {editLoading && <p className="form-loading-hint">Loading account...</p>}
          {error && <div className="platform-accounts-error" role="alert"><AlertCircle size={16} />{error}</div>}
          {renderFields(editForm, setEditForm, true)}
        </form>
      </Modal>
    </>
  );
}

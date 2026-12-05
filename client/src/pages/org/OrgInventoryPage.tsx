import {
  Plus,
  RotateCw,
  Save,
  Search,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link } from "react-router-dom";
import AsyncState from "../../components/AsyncState";
import OrganisationLayout from "../../components/OrganisationLayout";
import {
  apiErrorMessage,
  createDevice,
  listCategories,
  listOrgDevices,
  retireDevice,
  updateDevice,
  type Category,
  type ConditionGrade,
  type OrgDevice,
} from "../../lib/api";
import {
  conditionLabels,
  conditionStyles,
} from "../../lib/device-ui";

type DeviceStatusLabel = Record<DeviceStatus, string>;
type DeviceStatusStyle = Record<DeviceStatus, string>;

const statusLabels: DeviceStatusLabel = {
  AVAILABLE: "Available",
  RESERVED: "Reserved",
  ON_LOAN: "On loan",
  PENDING_INSPECTION: "Awaiting inspection",
  IN_REPAIR: "In repair",
  RETIRED: "Retired",
};

const statusStylesMap: DeviceStatusStyle = {
  AVAILABLE: "bg-emerald-50 text-emerald-700",
  RESERVED: "bg-amber-50 text-amber-700",
  ON_LOAN: "bg-blue-50 text-blue-700",
  PENDING_INSPECTION: "bg-slate-50 text-slate-700",
  IN_REPAIR: "bg-orange-50 text-orange-700",
  RETIRED: "bg-slate-100 text-slate-600",
};

type DeviceStatus =
  | "AVAILABLE"
  | "RESERVED"
  | "ON_LOAN"
  | "PENDING_INSPECTION"
  | "IN_REPAIR"
  | "RETIRED";

/** Organisation inventory: list devices, create, edit, and retire. */
export default function OrgInventoryPage() {
  const [devices, setDevices] = useState<OrgDevice[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [retiringId, setRetiringId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const page = await listOrgDevices();
    return page;
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([load(), listCategories()])
      .then(([page, categoryList]) => {
        if (!active) return;
        setDevices(page);
        setCategories(categoryList);
      })
      .catch((cause) => {
        if (active) setError(apiErrorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      const conditionGrade = formData.get("conditionGrade") as
        | ConditionGrade
        | null;
      await createDevice({
        name: String(formData.get("name")),
        description: String(formData.get("description") || null) || undefined,
        categoryId: String(formData.get("categoryId")),
        ...(formData.get("assetTag") ? { assetTag: String(formData.get("assetTag")) } : {}),
        ...(conditionGrade ? { conditionGrade } : {}),
      });
      setCreating(false);
      void load().then((page) => setDevices(page));
    } catch (cause) {
      setCreating(false);
      setError(apiErrorMessage(cause));
    }
  };

  const handleUpdate = async (id: string, form: FormData) => {
    setEditingId(id);
    setError(null);
    try {
      await updateDevice(id, {
        ...(form.get("name") ? { name: String(form.get("name")) } : {}),
        ...(form.get("description") !== null
          ? { description: String(form.get("description")) || null }
          : {}),
      });
      setEditingId(null);
      void load().then((page) => setDevices(page));
    } catch (cause) {
      setEditingId(null);
      setError(apiErrorMessage(cause));
    }
  };

  const handleRetire = async (id: string) => {
    setRetiringId(id);
    setError(null);
    try {
      await retireDevice(id);
      setRetiringId(null);
      void load().then((page) => setDevices(page));
    } catch (cause) {
      setRetiringId(null);
      setError(apiErrorMessage(cause));
    }
  };

  const filtered = useMemo(() => {
    const term = q.toLowerCase();
    return devices.filter(
      (device) =>
        device.name.toLowerCase().includes(term) ||
        device.assetTag.toLowerCase().includes(term) ||
        (device.description ?? "").toLowerCase().includes(term) ||
        device.category.name.toLowerCase().includes(term),
    );
  }, [devices, q]);

  return (
    <OrganisationLayout>
      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Inventory
            </h1>
            <p className="mt-3 text-sm text-slate-500">
              Manage the organisation's assistive-device inventory.
            </p>
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => load().then((page) => setDevices(page))}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RotateCw size={16} /> Refresh
            </button>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus size={16} /> Add device
            </button>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4 flex flex-col gap-4 sm:flex-row sm:items-center">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Search size={16} />
              <span className="sr-only">Search inventory</span>
              <input
                id="inventory-search"
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder="Search by name, asset tag, description or category"
                className="ml-3 flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />
            </label>
          </div>

          <AsyncState
            loading={loading}
            error={null}
            empty={!loading && filtered.length === 0}
            emptyTitle="No devices"
            emptyMessage="Add a device to start tracking inventory."
          >
            <>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Device
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Asset tag
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Category
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Condition
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Status
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((device) => {
                    const editing = editingId === device.id;
                    return (
                      <tr
                        key={device.id}
                        className="hover:bg-slate-50 transition"
                      >
                        <td className="px-5 py-4">
                          <Link
                            to={`/org/devices/${device.id}`}
                            className="font-semibold text-slate-900 hover:text-blue-700"
                          >
                            {device.name}
                          </Link>
                          <p className="mt-1 text-xs text-slate-500">
                            {device.description ?? "No description"}
                          </p>
                        </td>
                        <td className="px-5 py-4 font-mono text-xs text-slate-600">
                          {device.assetTag}
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {device.category.name}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${conditionStyles[device.conditionGrade]}`}
                          >
                            {conditionLabels[device.conditionGrade]}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStylesMap[device.status as DeviceStatus]}`
                          }
                          >
                            {statusLabels[device.status as DeviceStatus]}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          {editing ? (
                            <>
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.preventDefault();
                                  const form = event.currentTarget.form;
                                  if (form) handleUpdate(device.id, new FormData(form));
                                }}
                                form="edit-device-form"
                                disabled={editingId !== device.id}
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                              >
                                <Save size={14} /> Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="ml-2 inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <Link
                                to={`/org/devices/${device.id}`}
                                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Details
                              </Link>
                              {device.status === "AVAILABLE" ||
                              device.status === "RETIRED" ? (
                                <button
                                  type="button"
                                  onClick={() => handleRetire(device.id)}
                                  disabled={retiringId === device.id}
                                  className="ml-2 rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                                >
                                  {retiringId === device.id ? "Retiring…" : "Retire"}
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  Not eligible
                                </span>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          </AsyncState>
        </div>

        {/* Create device dialog */}
        {editingId === null && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-xl font-semibold text-slate-900">Add device</h2>
            <form
              onSubmit={handleCreate}
              className="grid gap-4 sm:grid-cols-4 items-end"
            >
              <div className="col-span-4 sm:col-span-2">
                <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Name
                </label>
                <input
                  name="name"
                  required
                  minLength={1}
                  maxLength={160}
                  className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Description
                </label>
                <textarea
                  name="description"
                  rows={2}
                  maxLength={2000}
                  className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Category
                </label>
                <select
                  name="categoryId"
                  required
                  className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  <option value="">Select a category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Asset tag (optional)
                </label>
                <input
                  name="assetTag"
                  maxLength={64}
                  className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Condition grade
                </label>
                <select
                  name="conditionGrade"
                  className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  <option value="">Default on intake</option>
                  {Object.entries(conditionLabels).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-4">
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  <Plus size={16} /> {creating ? "Adding…" : "Add device"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Edit device dialog */}
        {editingId !== null && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-xl font-semibold text-slate-900">Edit device</h2>
            <p className="mb-4 text-sm text-slate-600">
              Only the name and description can be changed here.
            </p>
            <form
              id="edit-device-form"
              onSubmit={(event) => {
                event.preventDefault();
                handleUpdate(editingId!, new FormData(event.currentTarget));
              }}
              className="grid gap-4 sm:grid-cols-2 items-end"
            >
              <div>
                <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Name
                </label>
                <input
                  name="name"
                  required
                  minLength={1}
                  maxLength={160}
                  className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Description
                </label>
                <textarea
                  name="description"
                  rows={2}
                  maxLength={2000}
                  className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div className="col-span-2">
                <button
                  type="submit"
                  disabled={editingId === null}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  <Save size={16} /> Save changes
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="ml-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </OrganisationLayout>
  );
}

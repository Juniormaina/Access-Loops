import { useCallback, useEffect, useState } from "react";
import { Download, Shield, UserCheck, UserX, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  listAdminUsers,
  updateUserStatus,
  type AdminUser,
  type Page,
} from "../../lib/api";
import AsyncState from "../../components/AsyncState";
import { apiErrorMessage } from "../../lib/api";

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-700",
  SUSPENDED: "bg-red-100 text-red-700",
};

const ROLE_COLORS: Record<string, string> = {
  ADMIN: "bg-purple-100 text-purple-700",
  USER: "bg-slate-100 text-slate-700",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminUsersPage() {
  const { user } = useAuth();
  const [data, setData] = useState<Page<AdminUser> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    platformRole: "",
    status: "",
    limit: 50,
  });
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
      });
      if (data?.nextCursor) params.set("cursor", data.nextCursor);
      const result = await listAdminUsers(Object.fromEntries(params));
      setData((prev) => (prev ? { ...result, items: [...prev.items, ...result.items] } : result));
    } catch (err) {
      setError("Failed to load users");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters, data?.nextCursor]);

  useEffect(() => {
    setData(null);
    fetchUsers();
  }, [filters]);

  const handleLoadMore = () => {
    if (data?.nextCursor && !loading) fetchUsers();
  };

  const handleStatusChange = async (userId: string, newStatus: "ACTIVE" | "SUSPENDED") => {
    setActionLoading(userId);
    try {
      await updateUserStatus(userId, { status: newStatus });
      setData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((u) => (u.id === userId ? { ...u, status: newStatus } : u)),
            }
          : null,
      );
    } catch (err) {
      alert(apiErrorMessage(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleExport = () => {
    if (!data) return;
    const csv = [
      ["ID", "Email", "Full Name", "Platform Role", "Status", "Active Org", "Created At"],
      ...data.items.map((u) => [
        u.id,
        u.email,
        u.fullName,
        u.platformRole,
        u.status,
        u.activeOrganisationId ?? "",
        formatDate(u.createdAt),
      ]),
    ]
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Platform Users</h1>
          <p className="mt-1 text-slate-500">Manage user accounts and platform roles across the platform.</p>
        </div>
        <button onClick={handleExport} disabled={!data || loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition">
          <Download size={16} />
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="roleFilter" className="mb-1 block text-xs font-medium text-slate-600">Platform Role</label>
            <select
              id="roleFilter"
              value={filters.platformRole}
              onChange={(e) => setFilters((f) => ({ ...f, platformRole: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500"
            >
              <option value="">All roles</option>
              <option value="ADMIN">ADMIN</option>
              <option value="USER">USER</option>
            </select>
          </div>
          <div>
            <label htmlFor="statusFilter" className="mb-1 block text-xs font-medium text-slate-600">Status</label>
            <select
              id="statusFilter"
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={() => setFilters({ platformRole: "", status: "", limit: 50 })}
              className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
            >
              <X size={14} /> Clear filters
            </button>
          </div>
        </div>
        <div className="mt-4 text-sm text-slate-500">
          Showing {data?.items.length ?? 0} users{data?.nextCursor && " (more available)"}
        </div>
      </div>

      {/* Table */}
      <AsyncState
        loading={loading}
        error={error}
        empty={!loading && !error && (!data || data.items.length === 0)}
        emptyMessage="No users match the current filters."
        onRetry={fetchUsers}
      >
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="w-44 px-4 py-3 text-left font-semibold text-slate-600">User</th>
                  <th className="w-32 px-4 py-3 text-left font-semibold text-slate-600">Platform Role</th>
                  <th className="w-32 px-4 py-3 text-left font-semibold text-slate-600">Status</th>
                  <th className="w-40 px-4 py-3 text-left font-semibold text-slate-600">Active Organisation</th>
                  <th className="w-36 px-4 py-3 text-left font-semibold text-slate-600">Created</th>
                  <th className="w-24 px-4 py-3 text-right font-semibold text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.items.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{u.fullName}</div>
                      <div className="text-sm text-slate-500">{u.email}</div>
                      <div className="font-mono text-xs text-slate-400">{u.id}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${ROLE_COLORS[u.platformRole]}`}>
                        <span className="mr-1">{u.platformRole === "ADMIN" ? <Shield size={12} /> : <UserCheck size={12} />}</span>
                        {u.platformRole}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[u.status]}`}>
                        <span className="mr-1">{u.status === "ACTIVE" ? <UserCheck size={12} /> : <UserX size={12} />}</span>
                        {u.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500">
                      {u.activeOrganisationId ? (
                        <span className="font-mono text-xs">{u.activeOrganisationId}</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500 whitespace-nowrap">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {u.id !== user?.id && (
                          <>
                            {u.status === "ACTIVE" ? (
                              <button
                                onClick={() => handleStatusChange(u.id, "SUSPENDED")}
                                disabled={actionLoading === u.id}
                                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition"
                              >
                                <UserX size={12} />
                                Suspend
                              </button>
                            ) : (
                              <button
                                onClick={() => handleStatusChange(u.id, "ACTIVE")}
                                disabled={actionLoading === u.id}
                                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-green-600 hover:bg-green-50 transition"
                              >
                                <UserCheck size={12} />
                                Activate
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data?.nextCursor && (
            <div className="border-t border-slate-200 px-4 py-4">
              <button
                onClick={handleLoadMore}
                disabled={loading}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition"
              >
                {loading ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
        </div>
      </AsyncState>
    </div>
  );
}
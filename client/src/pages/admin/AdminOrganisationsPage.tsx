import { useCallback, useEffect, useState } from "react";
import { Building2, Download, Shield, X, XCircle } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  listAdminOrganisations,
  verifyOrganisation,
  type AdminOrganisation,
  type Page,
} from "../../lib/api";
import AsyncState from "../../components/AsyncState";
import { apiErrorMessage } from "../../lib/api";

const VERIFICATION_COLORS: Record<string, string> = {
  UNVERIFIED: "bg-slate-100 text-slate-700",
  PENDING: "bg-amber-100 text-amber-700",
  VERIFIED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
};

const VERIFICATION_ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  UNVERIFIED: Shield,
  PENDING: Shield,
  VERIFIED: Shield,
  REJECTED: XCircle,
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

export default function AdminOrganisationsPage() {
  useAuth();
  const [data, setData] = useState<Page<AdminOrganisation> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    verificationStatus: "",
    limit: 50,
  });
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [verifyModal, setVerifyModal] = useState<{ org: AdminOrganisation; status: "VERIFIED" | "REJECTED" } | null>(null);
  const [notes, setNotes] = useState("");

  const fetchOrgs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
      });
      if (data?.nextCursor) params.set("cursor", data.nextCursor);
      const result = await listAdminOrganisations(Object.fromEntries(params));
      setData((prev) => (prev ? { ...result, items: [...prev.items, ...result.items] } : result));
    } catch (err) {
      setError("Failed to load organisations");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters, data?.nextCursor]);

  useEffect(() => {
    setData(null);
    fetchOrgs();
  }, [filters]);

  const handleLoadMore = () => {
    if (data?.nextCursor && !loading) fetchOrgs();
  };

  const openVerifyModal = (org: AdminOrganisation, status: "VERIFIED" | "REJECTED") => {
    setNotes("");
    setVerifyModal({ org, status });
  };

  const handleVerify = async () => {
    if (!verifyModal) return;
    setActionLoading(verifyModal.org.id);
    try {
      await verifyOrganisation(verifyModal.org.id, {
        verificationStatus: verifyModal.status,
        notes: notes || null,
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((o) =>
                o.id === verifyModal.org.id ? { ...o, verificationStatus: verifyModal.status } : o,
              ),
            }
          : null,
      );
      setVerifyModal(null);
    } catch (err) {
      alert(apiErrorMessage(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleExport = () => {
    if (!data) return;
    const csv = [
      ["ID", "Name", "Country", "Verification Status", "Owner ID", "Created At", "Updated At"],
      ...data.items.map((o) => [
        o.id,
        o.name,
        o.countryCode,
        o.verificationStatus,
        o.ownerId,
        formatDate(o.createdAt),
        formatDate(o.updatedAt),
      ]),
    ]
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `organisations-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Organisations</h1>
          <p className="mt-1 text-slate-500">Review and verify organisations on the platform.</p>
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
            <label htmlFor="verificationFilter" className="mb-1 block text-xs font-medium text-slate-600">Verification Status</label>
            <select
              id="verificationFilter"
              value={filters.verificationStatus}
              onChange={(e) => setFilters((f) => ({ ...f, verificationStatus: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500"
            >
              <option value="">All statuses</option>
              <option value="UNVERIFIED">UNVERIFIED</option>
              <option value="PENDING">PENDING</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={() => setFilters({ verificationStatus: "", limit: 50 })}
              className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
            >
              <X size={14} /> Clear filters
            </button>
          </div>
        </div>
        <div className="mt-4 text-sm text-slate-500">
          Showing {data?.items.length ?? 0} organisations{data?.nextCursor && " (more available)"}
        </div>
      </div>

      {/* Table */}
      <AsyncState
        loading={loading}
        error={error}
        empty={!loading && !error && (!data || data.items.length === 0)}
        emptyMessage="No organisations match the current filters."
        onRetry={fetchOrgs}
      >
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="w-48 px-4 py-3 text-left font-semibold text-slate-600">Organisation</th>
                  <th className="w-24 px-4 py-3 text-left font-semibold text-slate-600">Country</th>
                  <th className="w-40 px-4 py-3 text-left font-semibold text-slate-600">Verification</th>
                  <th className="w-36 px-4 py-3 text-left font-semibold text-slate-600">Owner</th>
                  <th className="w-36 px-4 py-3 text-left font-semibold text-slate-600">Created</th>
                  <th className="w-32 px-4 py-3 text-right font-semibold text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.items.map((o) => {
                  const Icon = VERIFICATION_ICONS[o.verificationStatus] || Shield;
                  return (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-100 text-purple-700">
                            <Building2 size={20} />
                          </div>
                          <div>
                            <div className="font-medium text-slate-900">{o.name}</div>
                            <div className="font-mono text-xs text-slate-400">{o.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-500 uppercase">{o.countryCode}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${VERIFICATION_COLORS[o.verificationStatus]}`}>
                          <span className="mr-1"><Icon size={12} /></span>
                          {o.verificationStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{o.ownerId}</td>
                      <td className="px-4 py-3 text-sm text-slate-500 whitespace-nowrap">{formatDate(o.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {o.verificationStatus === "UNVERIFIED" || o.verificationStatus === "PENDING" ? (
                            <>
                              <button
                                onClick={() => openVerifyModal(o, "VERIFIED")}
                                disabled={actionLoading === o.id}
                                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-green-600 hover:bg-green-50 transition"
                              >
                                <span className="text-green-600"><Shield size={12} /></span>
                                Verify
                              </button>
                              <button
                                onClick={() => openVerifyModal(o, "REJECTED")}
                                disabled={actionLoading === o.id}
                                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition"
                              >
                                <span className="text-red-600"><XCircle size={12} /></span>
                                Reject
                              </button>
                            </>
                          ) : o.verificationStatus === "REJECTED" ? (
                            <button
                              onClick={() => openVerifyModal(o, "VERIFIED")}
                              disabled={actionLoading === o.id}
                              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-green-600 hover:bg-green-50 transition"
                            >
                              <span className="text-green-600"><Shield size={12} /></span>
                              Re-verify
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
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

      {/* Verify/Reject Modal */}
      {verifyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setVerifyModal(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-slate-900">
              {verifyModal.status === "VERIFIED" ? "Verify Organisation" : "Reject Organisation"}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {verifyModal.status === "VERIFIED"
                ? `Mark "${verifyModal.org.name}" as verified on the platform.`
                : `Mark "${verifyModal.org.name}" as rejected. This action can be reversed.`}
            </p>
            <div className="mt-6">
              <label htmlFor="notes" className="mb-1 block text-sm font-medium text-slate-700">
                Notes (optional)
              </label>
              <textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                placeholder="Internal notes for this decision..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setVerifyModal(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
              <button
                onClick={handleVerify}
                disabled={actionLoading === verifyModal.org.id}
                className={`rounded-lg px-4 py-2 text-sm font-medium text-white ${
                  verifyModal.status === "VERIFIED" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"
                } disabled:opacity-50`}
              >
                {actionLoading === verifyModal.org.id ? "Processing…" : verifyModal.status === "VERIFIED" ? "Verify" : "Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
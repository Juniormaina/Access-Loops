import { useCallback, useEffect, useState } from "react";
import { Download, Eye, RefreshCw, Shield, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  listAdminAuditLogs,
  verifyAdminAuditChain,
  type AuditLogEntry,
  type AuditLogsPage,
  type AuditVerifyResult,
} from "../../lib/api";
import AsyncState from "../../components/AsyncState";

const ACTION_COLORS: Record<string, string> = {
  create: "bg-green-100 text-green-700",
  update: "bg-blue-100 text-blue-700",
  delete: "bg-red-100 text-red-700",
  approve: "bg-emerald-100 text-emerald-700",
  reject: "bg-rose-100 text-rose-700",
  handover: "bg-amber-100 text-amber-700",
  return: "bg-cyan-100 text-cyan-700",
  cancel: "bg-slate-100 text-slate-700",
  verify: "bg-purple-100 text-purple-700",
  suspend: "bg-orange-100 text-orange-700",
  activate: "bg-teal-100 text-teal-700",
  login: "bg-indigo-100 text-indigo-700",
  logout: "bg-slate-100 text-slate-700",
  system: "bg-gray-100 text-gray-700",
};

function getActionColor(action: string): string {
  const prefix = action.split(".")[0];
  return ACTION_COLORS[prefix] ?? "bg-slate-100 text-slate-700";
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatMetadata(metadata: Record<string, string | number | boolean | null>): string {
  if (!metadata || Object.keys(metadata).length === 0) return "—";
  return Object.entries(metadata)
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");
}

export default function AdminAuditLogsPage() {
  useAuth();
  const [data, setData] = useState<AuditLogsPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    action: "",
    entityType: "",
    actor: "",
    from: "",
    to: "",
    chainKey: "platform",
    limit: 50,
  });
  const [verifyParams, setVerifyParams] = useState({ chainKey: "platform", fromSeq: "", limit: 100 });
  const [verifyResult, setVerifyResult] = useState<AuditVerifyResult | null>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
      });
      if (data?.nextCursor) params.set("cursor", data.nextCursor);
      const result = await listAdminAuditLogs(Object.fromEntries(params));
      setData((prev) => (prev ? { ...result, items: [...prev.items, ...result.items] } : result));
    } catch (err) {
      setError("Failed to load audit logs");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters, data?.nextCursor]);

  useEffect(() => {
    setData(null);
    fetchLogs();
  }, [filters]);

  const handleLoadMore = () => {
    if (data?.nextCursor && !loading) fetchLogs();
  };

  const handleVerify = async () => {
    setVerifyLoading(true);
    try {
      const result = await verifyAdminAuditChain(verifyParams);
      setVerifyResult(result);
    } catch (err) {
      console.error(err);
      alert("Verification failed");
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleExport = () => {
    if (!data) return;
    const csv = [
      ["Chain Seq", "Created At", "Action", "Entity Type", "Entity ID", "Actor", "Metadata"],
      ...data.items.map((e) => [
        e.chainSeq,
        formatDate(e.createdAt),
        e.action,
        e.entityType,
        e.entityId ?? "",
        e.actorUserId ?? "",
        formatMetadata(e.metadata),
      ]),
    ]
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Platform Audit Logs</h1>
          <p className="mt-1 text-slate-500">
            Immutable hash-chained audit trail for all platform operations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={handleExport} disabled={!data || loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition">
            <Download size={16} />
            Export CSV
          </button>
          <button onClick={() => setShowVerifyModal(true)} className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 transition">
            <Shield size={16} />
            Verify Chain
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2">
            <label htmlFor="action" className="mb-1 block text-xs font-medium text-slate-600">Action</label>
            <input
              id="action"
              type="text"
              placeholder="e.g. device.create, user.suspend"
              value={filters.action}
              onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500"
            />
          </div>
          <div>
            <label htmlFor="entityType" className="mb-1 block text-xs font-medium text-slate-600">Entity Type</label>
            <input
              id="entityType"
              type="text"
              placeholder="e.g. device, request, loan"
              value={filters.entityType}
              onChange={(e) => setFilters((f) => ({ ...f, entityType: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500"
            />
          </div>
          <div>
            <label htmlFor="actor" className="mb-1 block text-xs font-medium text-slate-600">Actor (UUID)</label>
            <input
              id="actor"
              type="text"
              placeholder="User UUID"
              value={filters.actor}
              onChange={(e) => setFilters((f) => ({ ...f, actor: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500"
            />
          </div>
          <div>
            <label htmlFor="from" className="mb-1 block text-xs font-medium text-slate-600">From</label>
            <input
              id="from"
              type="datetime-local"
              value={filters.from}
              onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500"
            />
          </div>
          <div>
            <label htmlFor="to" className="mb-1 block text-xs font-medium text-slate-600">To</label>
            <input
              id="to"
              type="datetime-local"
              value={filters.to}
              onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500"
            />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button
            onClick={() => setFilters({ action: "", entityType: "", actor: "", from: "", to: "", chainKey: "platform", limit: 50 })}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
          >
            <X size={14} /> Clear filters
          </button>
          <span className="text-sm text-slate-500">
            Showing {data?.items.length ?? 0} entries
            {data?.nextCursor && " (more available)"}
          </span>
        </div>
      </div>

      {/* Table */}
      <AsyncState
        loading={loading}
        error={error}
        empty={!loading && !error && (!data || data.items.length === 0)}
        emptyMessage="No audit logs match the current filters."
        onRetry={fetchLogs}
      >
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="w-24 px-4 py-3 text-left font-semibold text-slate-600">Chain Seq</th>
                  <th className="w-40 px-4 py-3 text-left font-semibold text-slate-600">Timestamp</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Action</th>
                  <th className="w-40 px-4 py-3 text-left font-semibold text-slate-600">Entity</th>
                  <th className="w-36 px-4 py-3 text-left font-semibold text-slate-600">Actor</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Metadata</th>
                  <th className="w-12 px-4 py-3 text-center font-semibold text-slate-600"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.items.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-slate-500">{entry.chainSeq}</td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{formatDate(entry.createdAt)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${getActionColor(entry.action)}`}>
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-700">{entry.entityType}</div>
                      {entry.entityId && <div className="font-mono text-xs text-slate-400">{entry.entityId}</div>}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {entry.actorUserId ?? "system"}
                    </td>
                    <td className="px-4 py-3 text-slate-500 max-w-xs truncate">{formatMetadata(entry.metadata)}</td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => setSelectedEntry(entry)}
                        className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
                        aria-label="View details"
                      >
                        <Eye size={16} />
                      </button>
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
                {loading ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Loading…
                  </>
                ) : (
                  "Load more"
                )}
              </button>
            </div>
          )}
        </div>
      </AsyncState>

      {/* Detail Modal */}
      {selectedEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setSelectedEntry(null)}>
          <div className="w-full max-w-3xl max-h-[80vh] rounded-2xl bg-white overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">Audit Log Detail</h2>
              <button onClick={() => setSelectedEntry(null)} className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100"><X size={20} /></button>
            </div>
            <div className="p-6 overflow-y-auto">
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-slate-500">ID</dt>
                  <dd className="mt-1 font-mono text-sm text-slate-900 break-all">{selectedEntry.id}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Chain Seq</dt>
                  <dd className="mt-1 font-mono text-sm text-slate-900">{selectedEntry.chainSeq}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Chain Key</dt>
                  <dd className="mt-1 font-mono text-sm text-slate-900">{selectedEntry.chainKey}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Timestamp</dt>
                  <dd className="mt-1 text-sm text-slate-900">{formatDate(selectedEntry.createdAt)}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500">Action</dt>
                  <dd className="mt-1 inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium">{selectedEntry.action}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500">Entity</dt>
                  <dd className="mt-1 text-sm text-slate-900">{selectedEntry.entityType} {selectedEntry.entityId && `(${selectedEntry.entityId})`}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500">Actor</dt>
                  <dd className="mt-1 font-mono text-sm text-slate-900">{selectedEntry.actorUserId ?? "system"}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500">Request ID</dt>
                  <dd className="mt-1 font-mono text-sm text-slate-900">{selectedEntry.requestId ?? "—"}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500">Previous Hash</dt>
                  <dd className="mt-1 font-mono text-xs text-slate-700 break-all">{selectedEntry.prevHash}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500">Row Hash</dt>
                  <dd className="mt-1 font-mono text-xs text-slate-700 break-all">{selectedEntry.rowHash}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500">Metadata</dt>
                  <dd className="mt-1">
                    <pre className="rounded-lg bg-slate-50 p-3 text-xs overflow-auto max-h-48">{JSON.stringify(selectedEntry.metadata, null, 2) || "—"}</pre>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}

      {/* Verify Modal */}
      {showVerifyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setShowVerifyModal(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-slate-900">Verify Hash Chain</h2>
            <p className="mt-2 text-sm text-slate-500">Verify a bounded range of the platform audit chain.</p>
            <div className="mt-6 space-y-4">
              <div>
                <label htmlFor="verifyChainKey" className="mb-1 block text-sm font-medium text-slate-700">Chain Key</label>
                <input
                  id="verifyChainKey"
                  type="text"
                  value={verifyParams.chainKey}
                  onChange={(e) => setVerifyParams((v) => ({ ...v, chainKey: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500"
                />
              </div>
              <div>
                <label htmlFor="verifyFromSeq" className="mb-1 block text-sm font-medium text-slate-700">From Sequence</label>
                <input
                  id="verifyFromSeq"
                  type="text"
                  placeholder="e.g. 1000"
                  value={verifyParams.fromSeq}
                  onChange={(e) => setVerifyParams((v) => ({ ...v, fromSeq: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500"
                />
              </div>
              <div>
                <label htmlFor="verifyLimit" className="mb-1 block text-sm font-medium text-slate-700">Limit (max 1000)</label>
                <input
                  id="verifyLimit"
                  type="number"
                  min="1"
                  max="1000"
                  value={verifyParams.limit}
                  onChange={(e) => setVerifyParams((v) => ({ ...v, limit: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setShowVerifyModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
              <button onClick={handleVerify} disabled={verifyLoading} className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50">
                {verifyLoading ? "Verifying…" : "Verify"}
              </button>
            </div>
            {verifyResult && (
              <div className={`mt-6 rounded-lg p-4 ${verifyResult.valid ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"}`}>
                <div className="flex items-center gap-2">
                  <span className={verifyResult.valid ? "text-green-600" : "text-red-600"}>
                    {verifyResult.valid ? "✓ Valid" : "✗ Invalid"}
                  </span>
                  <span className="text-sm font-medium">{verifyResult.valid ? "Chain verified successfully" : "Chain verification failed"}</span>
                </div>
                <dl className="mt-4 grid gap-2 text-sm text-slate-700">
                  <div><span className="font-medium">Checked:</span> {verifyResult.checked}</div>
                  <div><span className="font-medium">First Broken Seq:</span> {verifyResult.firstBrokenSeq ?? "None"}</div>
                  <div><span className="font-medium">Next Seq:</span> {verifyResult.nextSeq}</div>
                </dl>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
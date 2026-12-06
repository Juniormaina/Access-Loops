import { RotateCw, Search } from "lucide-react";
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
  decideRequest,
  listOrgRequests,
  newIdempotencyKey,
  type OrgRequest,
  type RequestStatus,
} from "../../lib/api";
import { formatDate, statusLabels, statusStyles } from "../../lib/device-ui";

const filterOptions: Array<{ value: RequestStatus | "ALL"; label: string }> = [
  { value: "ALL", label: "All statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
];

/** Organisation requests queue: review and decide pending device requests. */
export default function OrgRequestsPage() {
  const [requests, setRequests] = useState<OrgRequest[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<RequestStatus | "ALL">("ALL");
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [decisionEvent, setDecisionEvent] = useState<"APPROVE" | "REJECT">(
    "APPROVE",
  );

  const load = useCallback(async (nextCursor: string | null) => {
    const page = await listOrgRequests({
      status: filter === "ALL" ? undefined : filter,
      cursor: nextCursor ?? undefined,
    });
    return page;
  }, [filter]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    load(null)
      .then((page) => {
        if (!active) return;
        setRequests(page.items);
        setCursor(page.nextCursor);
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

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await load(cursor);
      setRequests((current) => [...current, ...page.items]);
      setCursor(page.nextCursor);
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setLoadingMore(false);
    }
  };

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === "PENDING").length,
    [requests],
  );

  const handleDecide = async (id: string) => {
    setDecidingId(id);
    setError(null);
    try {
      const result = await decideRequest(
        id,
        decisionEvent,
        { reason: decisionReason.trim() },
        newIdempotencyKey(),
      );
      setRequests((current) =>
        current.map((item) =>
          item.id === result.id ? { ...item, status: result.status } : item,
        ),
      );
      setDecidingId(null);
      setDecisionReason("");
    } catch (cause) {
      setDecidingId(null);
      setError(apiErrorMessage(cause));
    }
  };

  const filtered = useMemo(() => {
    if (filter === "ALL") return requests;
    return requests.filter((r) => r.status === filter);
  }, [requests, filter]);

  return (
    <OrganisationLayout>
      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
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
              Requests to decide
            </h1>
            <p className="mt-3 text-sm text-slate-500">
              Review and approve or reject device requests from your
              organisation's beneficiaries.
            </p>
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => load(null).then((page) => setRequests(page.items))}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RotateCw size={16} /> Refresh
            </button>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Search size={16} />
              <select
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value as RequestStatus | "ALL")
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              >
                {filterOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-white">
          <AsyncState
            loading={loading}
            error={null}
            empty={!loading && filtered.length === 0}
            emptyTitle="No requests"
            emptyMessage={
              filter === "ALL"
                ? "No device requests for your organisation yet."
                : `No ${filter.toLowerCase()} requests.`
            }
          >
            <>
              <ul className="divide-y divide-slate-100">
                {filtered.map((request) => (
                  <li key={request.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <Link
                          to={`/org/devices/${request.deviceId}`}
                          className="font-semibold text-slate-900 hover:text-blue-700"
                        >
                          Device {request.deviceId}
                        </Link>
                        <p className="mt-1 text-xs text-slate-500">
                          Requested {formatDate(request.requestedStartsAt)} –{" "}
                          {formatDate(request.requestedDueAt)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Submitted {formatDate(request.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[request.status]}`}
                      >
                        {statusLabels[request.status]}
                      </span>
                    </div>
                    {request.status === "PENDING" && (
                      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <p className="mb-3 text-sm text-slate-700">
                          Decision reason (operational, non-clinical)
                        </p>
                        <textarea
                          value={decisionReason}
                          onChange={(event) =>
                            setDecisionReason(event.target.value)
                          }
                          rows={2}
                          maxLength={500}
                          placeholder="Why this request is approved or rejected"
                          className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        />
                        <div className="mt-3 flex gap-2">
                          <label className="flex items-center gap-2 text-sm text-slate-600">
                            <input
                              type="radio"
                              name={`decision-${request.id}`}
                              value="APPROVE"
                              checked={decisionEvent === "APPROVE"}
                              onChange={() => setDecisionEvent("APPROVE")}
                              className="appearance-none"
                            />
                            Approve
                          </label>
                          <label className="flex items-center gap-2 text-sm text-slate-600">
                            <input
                              type="radio"
                              name={`decision-${request.id}`}
                              value="REJECT"
                              checked={decisionEvent === "REJECT"}
                              onChange={() => setDecisionEvent("REJECT")}
                              className="appearance-none"
                            />
                            Reject
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDecide(request.id)}
                          disabled={decidingId === request.id}
                          className="mt-3 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {decidingId === request.id ? "Deciding…" : "Record decision"}
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {cursor && (
                <div className="mt-8 flex justify-center border-t border-slate-100 pt-6">
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {loadingMore ? "Loading…" : "Load more"}
                  </button>
                </div>
              )}
            </>
          </AsyncState>

          <div className="mt-6 flex items-center gap-3">
            <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles.PENDING}`}>
              {pendingCount} pending
            </span>
          </div>
        </div>
      </div>
    </OrganisationLayout>
  );
}

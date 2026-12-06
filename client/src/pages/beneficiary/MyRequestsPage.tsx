import { ClipboardList, RotateCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AsyncState from "../../components/AsyncState";
import BeneficiaryLayout from "../../components/BeneficiaryLayout";
import {
  apiErrorMessage,
  cancelRequest,
  listMyRequests,
  newIdempotencyKey,
  type DeviceRequest,
} from "../../lib/api";
import { formatDate, statusLabels, statusStyles } from "../../lib/device-ui";

/** Lists the beneficiary's own device requests with cancel support. */
export default function MyRequestsPage() {
  const [requests, setRequests] = useState<DeviceRequest[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const load = useCallback(async (nextCursor: string | null) => {
    const page = await listMyRequests(nextCursor ?? undefined);
    return page;
  }, []);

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

  const handleCancel = async (id: string) => {
    setCancellingId(id);
    setError(null);
    try {
      const updated = await cancelRequest(id, newIdempotencyKey());
      setRequests((current) =>
        current.map((item) =>
          item.id === updated.id ? { ...item, status: updated.status } : item,
        ),
      );
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <BeneficiaryLayout>
      <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
        <section className="mb-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
            <ClipboardList size={14} />
            Your requests
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
            My device requests
          </h1>
          <p className="mt-3 text-sm leading-7 text-slate-500">
            Track the status of the devices you have requested.
          </p>
        </section>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <AsyncState
          loading={loading}
          error={null}
          empty={!loading && requests.length === 0}
          emptyTitle="No requests yet"
          emptyMessage="Browse the device directory and request a device to get started."
        >
          <>
            <ul className="space-y-4">
              {requests.map((request) => (
                <li
                  key={request.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Device
                      </p>
                      <Link
                        to={`/devices/${request.deviceId}`}
                        className="mt-1 inline-block font-bold text-slate-900 hover:text-blue-700"
                      >
                        {request.deviceId}
                      </Link>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[request.status]}`}
                    >
                      {statusLabels[request.status]}
                    </span>
                  </div>

                  <dl className="mt-4 grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Requested period
                      </dt>
                      <dd className="mt-1">
                        {formatDate(request.requestedStartsAt)} –{" "}
                        {formatDate(request.requestedDueAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Submitted
                      </dt>
                      <dd className="mt-1">{formatDate(request.createdAt)}</dd>
                    </div>
                  </dl>

                  {request.status === "PENDING" && (
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => handleCancel(request.id)}
                        disabled={cancellingId === request.id}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        <RotateCw size={15} />
                        {cancellingId === request.id
                          ? "Cancelling…"
                          : "Cancel request"}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>

            {cursor && (
              <div className="mt-8 flex justify-center">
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
      </div>
    </BeneficiaryLayout>
  );
}
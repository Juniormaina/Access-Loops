import { RotateCw } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncState from "../../components/AsyncState";
import OrganisationLayout from "../../components/OrganisationLayout";
import {
  apiErrorMessage,
  listOrgLoans,
  newIdempotencyKey,
  transitionLoan,
  type OrgLoan,
} from "../../lib/api";
import { formatDate } from "../../lib/device-ui";

type LoanStatus = "SCHEDULED" | "ACTIVE" | "RETURNED" | "CANCELLED";

const statusLabels: Record<LoanStatus, string> = {
  SCHEDULED: "Scheduled",
  ACTIVE: "Active",
  RETURNED: "Returned",
  CANCELLED: "Cancelled",
};

const statusStyles: Record<LoanStatus, string> = {
  SCHEDULED: "bg-amber-50 text-amber-700",
  ACTIVE: "bg-blue-50 text-blue-700",
  RETURNED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-slate-100 text-slate-600",
};

/** Organisation loans: track custody and hand over, return, or cancel loans. */
export default function OrgLoansPage() {
  const [loans, setLoans] = useState<OrgLoan[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [transitioningId, setTransitioningId] = useState<string | null>(null);

  const load = useCallback(async (nextCursor: string | null) => {
    const page = await listOrgLoans({
      overdue: overdueOnly,
      cursor: nextCursor ?? undefined,
    });
    return page;
  }, [overdueOnly]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    load(null)
      .then((page) => {
        if (!active) return;
        setLoans(page.items);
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
      setLoans((current) => [...current, ...page.items]);
      setCursor(page.nextCursor);
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setLoadingMore(false);
    }
  };

  const handleTransition = async (
    id: string,
    event: "HANDOVER" | "RETURN" | "CANCEL",
  ) => {
    setTransitioningId(id);
    setError(null);
    try {
      const result = await transitionLoan(id, event, newIdempotencyKey());
      setLoans((current) =>
        current.map((item) =>
          item.id === result.id ? { ...item, status: result.status } : item,
        ),
      );
      setTransitioningId(null);
    } catch (cause) {
      setTransitioningId(null);
      setError(apiErrorMessage(cause));
    }
  };

  const filtered = useMemo(() => loans, [loans]);
  const activeCount = loans.filter((l) => l.status === "ACTIVE").length;
  const overdueCount = loans.filter((l) => l.overdue).length;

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
              Loans
            </h1>
            <p className="mt-3 text-sm text-slate-500">
              Track device custody: hand over, return, or cancel loans.
            </p>
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => load(null).then((page) => setLoans(page.items))}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RotateCw size={16} /> Refresh
            </button>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(event) => setOverdueOnly(event.target.checked)}
                className="appearance-none"
              />
              Overdue only
            </label>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-3 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900">
              {activeCount} active &middot; {overdueCount} overdue
            </p>
          </div>

          <AsyncState
            loading={loading}
            error={null}
            empty={!loading && filtered.length === 0}
            emptyTitle="No loans"
            emptyMessage="No custody records for your organisation yet."
          >
            <>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Loan
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Device
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Borrower
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Due
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Status
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400 text-right">
                      Custody
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((loan) => {
                    const status = loan.status as LoanStatus;
                    return (
                      <tr key={loan.id} className="hover:bg-slate-50 transition">
                        <td className="px-5 py-4 font-mono text-xs text-slate-600">
                          {loan.id}
                        </td>
                        <td className="px-5 py-4 font-mono text-xs text-slate-600">
                          {loan.deviceId}
                        </td>
                        <td className="px-5 py-4 font-mono text-xs text-slate-600">
                          {loan.borrowerId}
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {formatDate(loan.dueAt)}
                          {loan.overdue && (
                            <span className="ml-2 text-xs font-semibold text-red-700">
                              OVERDUE
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[status]}`}
                          >
                            {statusLabels[status]}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          {loan.status === "SCHEDULED" && (
                            <button
                              type="button"
                              onClick={() => handleTransition(loan.id, "HANDOVER")}
                              disabled={transitioningId === loan.id}
                              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                            >
                              {transitioningId === loan.id
                                ? "Handing over…"
                                : "Hand over"}
                            </button>
                          )}
                          {(loan.status === "ACTIVE" ||
                            loan.status === "SCHEDULED") && (
                            <button
                              type="button"
                              onClick={() => handleTransition(loan.id, "RETURN")}
                              disabled={transitioningId === loan.id}
                              className="ml-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                            >
                              {transitioningId === loan.id
                                ? "Returning…"
                                : "Return"}
                            </button>
                          )}
                          {loan.status === "SCHEDULED" && (
                            <button
                              type="button"
                              onClick={() => handleTransition(loan.id, "CANCEL")}
                              disabled={transitioningId === loan.id}
                              className="ml-2 rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                            >
                              {transitioningId === loan.id
                                ? "Cancelling…"
                                : "Cancel"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
        </div>
      </div>
    </OrganisationLayout>
  );
}

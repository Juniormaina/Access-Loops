import type { ReactNode } from "react";

interface AsyncStateProps {
  loading: boolean;
  error: string | null;
  empty?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  onRetry?: () => void;
  children: ReactNode;
}

/** Renders loading, error, empty, or content states for an async view. */
export default function AsyncState({
  loading,
  error,
  empty = false,
  emptyTitle = "Nothing here yet",
  emptyMessage,
  onRetry,
  children,
}: AsyncStateProps) {
  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <span className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-blue-700" />
          <p className="text-sm font-medium">Loading…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-red-200 bg-red-50 px-6 py-8 text-center"
      >
        <h3 className="font-semibold text-red-800">Something went wrong</h3>
        <p className="mt-2 text-sm leading-6 text-red-700">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  if (empty) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
        <h3 className="font-bold text-slate-800">{emptyTitle}</h3>
        {emptyMessage && (
          <p className="mt-2 text-sm text-slate-500">{emptyMessage}</p>
        )}
      </div>
    );
  }

  return <>{children}</>;
}
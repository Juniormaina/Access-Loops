import {
  ArrowRight,
  CheckCircle2,
  Heart,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import DeviceIcon from "../../components/DeviceIcon";
import { Link } from "react-router-dom";
import AsyncState from "../../components/AsyncState";
import BeneficiaryLayout from "../../components/BeneficiaryLayout";
import {
  apiErrorMessage,
  listCategories,
  listDevices,
  type Category,
  type ConditionGrade,
  type DeviceSummary,
} from "../../lib/api";
import { conditionLabels, conditionStyles } from "../../lib/device-ui";

const CONDITION_OPTIONS: ConditionGrade[] = [
  "EXCELLENT",
  "GOOD",
  "FAIR",
  "POOR",
  "UNSAFE",
];

/** Live assistive-device directory backed by GET /devices. */
export default function DeviceDirectoryPage() {
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryId, setCategoryId] = useState("ALL");
  const [minimumCondition, setMinimumCondition] = useState("ALL");
  const [categories, setCategories] = useState<Category[]>([]);

  const [devices, setDevices] = useState<DeviceSummary[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Debounce the free-text search before hitting the API.
  useEffect(() => {
    const handle = window.setTimeout(() => setSearchTerm(searchInput.trim()), 350);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    listCategories()
      .then((rows) => {
        if (active) setCategories(rows);
      })
      .catch(() => {
        /* category filter is optional; ignore failures */
      });
    return () => {
      active = false;
    };
  }, []);

  const buildParams = useCallback(
    (nextCursor: string | null) => ({
      q: searchTerm || undefined,
      categoryId: categoryId === "ALL" ? undefined : categoryId,
      minimumConditionGrade:
        minimumCondition === "ALL"
          ? undefined
          : (minimumCondition as ConditionGrade),
      cursor: nextCursor ?? undefined,
    }),
    [searchTerm, categoryId, minimumCondition],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    listDevices(buildParams(null))
      .then((page) => {
        if (!active) return;
        setDevices(page.items);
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
  }, [buildParams]);

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await listDevices(buildParams(cursor));
      setDevices((current) => [...current, ...page.items]);
      setCursor(page.nextCursor);
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setLoadingMore(false);
    }
  };

  const hasFilters = useMemo(
    () => Boolean(searchTerm) || categoryId !== "ALL" || minimumCondition !== "ALL",
    [searchTerm, categoryId, minimumCondition],
  );

  const clearFilters = () => {
    setSearchInput("");
    setSearchTerm("");
    setCategoryId("ALL");
    setMinimumCondition("ALL");
  };

  return (
    <BeneficiaryLayout>
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <section className="mb-9">
          <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            <Heart size={14} />
            Assistive device directory
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Find the support you need
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-500 sm:text-base">
            Explore devices listed by verified organisations. Review their
            descriptions and condition information to discover available
            support.
          </p>
        </section>

        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="grid gap-4 md:grid-cols-[1fr_220px_220px]">
            <div>
              <label
                htmlFor="device-search"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Search devices
              </label>
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
                <Search size={19} className="shrink-0 text-slate-400" />
                <input
                  id="device-search"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search by device name..."
                  className="w-full bg-transparent py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="category-filter"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Category
              </label>
              <div className="relative">
                <SlidersHorizontal
                  size={17}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <select
                  id="category-filter"
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                  className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="ALL">All categories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="condition-filter"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Minimum condition
              </label>
              <div className="relative">
                <SlidersHorizontal
                  size={17}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <select
                  id="condition-filter"
                  value={minimumCondition}
                  onChange={(event) => setMinimumCondition(event.target.value)}
                  className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="ALL">Any condition</option>
                  {CONDITION_OPTIONS.map((grade) => (
                    <option key={grade} value={grade}>
                      {conditionLabels[grade]} and above
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Available devices
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {devices.length} {devices.length === 1 ? "device" : "devices"}{" "}
                shown
              </p>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                Clear filters
              </button>
            )}
          </div>

          <AsyncState
            loading={loading}
            error={error}
            empty={!loading && !error && devices.length === 0}
            emptyTitle="No matching devices found"
            emptyMessage="Try another search term or change your filters."
            onRetry={clearFilters}
          >
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {devices.map((device) => (
                  <article
                    key={device.id}
                    className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-900/5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                        <DeviceIcon categoryName={device.category.name} size={25} />
                      </span>
                      <span
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold ${conditionStyles[device.conditionGrade]}`}
                      >
                        {conditionLabels[device.conditionGrade]}
                      </span>
                    </div>

                    <div className="mt-5 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                        {device.category.name}
                      </p>
                      <h3 className="mt-2 text-lg font-bold text-slate-900">
                        {device.name}
                      </h3>
                      <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-500">
                        {device.description ?? "No description provided."}
                      </p>
                    </div>

                    <div className="mt-5 border-t border-slate-100 pt-4">
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <CheckCircle2 size={16} className="text-emerald-600" />
                        {device.organisation.name}
                      </div>
                      <p className="mt-2 text-xs text-slate-400">
                        Country: {device.organisation.countryCode}
                      </p>
                      <Link
                        to={`/devices/${device.id}`}
                        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-800"
                      >
                        View device details
                        <ArrowRight size={17} />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>

              {cursor && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {loadingMore ? "Loading…" : "Load more devices"}
                  </button>
                </div>
              )}
            </>
          </AsyncState>
        </section>
      </div>
    </BeneficiaryLayout>
  );
}
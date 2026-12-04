import {
  Accessibility,
  ArrowRight,
  CheckCircle2,
  Filter,
  Heart,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

type ConditionGrade = "EXCELLENT" | "GOOD" | "FAIR" | "POOR" | "UNSAFE";

type Device = {
  id: string;
  name: string;
  description: string;
  conditionGrade: ConditionGrade;
  category: string;
  organisation: string;
  countryCode: string;
};

const demoDevices: Device[] = [
  {
    id: "demo-1",
    name: "Manual Wheelchair",
    description:
      "A standard manual wheelchair designed to support everyday mobility and independent movement.",
    conditionGrade: "EXCELLENT",
    category: "Mobility",
    organisation: "Community Health Support",
    countryCode: "NG",
  },
  {
    id: "demo-2",
    name: "Walking Crutches",
    description:
      "Adjustable walking crutches designed to provide additional support during movement.",
    conditionGrade: "GOOD",
    category: "Mobility",
    organisation: "Community Health Support",
    countryCode: "NG",
  },
  {
    id: "demo-3",
    name: "Digital Hearing Aid",
    description:
      "A compact hearing support device designed to assist people with hearing difficulties.",
    conditionGrade: "EXCELLENT",
    category: "Hearing",
    organisation: "Inclusive Care Network",
    countryCode: "NG",
  },
  {
    id: "demo-4",
    name: "White Mobility Cane",
    description:
      "A lightweight mobility cane designed to support orientation and safer movement.",
    conditionGrade: "FAIR",
    category: "Visual Support",
    organisation: "Inclusive Care Network",
    countryCode: "NG",
  },
];

const conditionStyles: Record<ConditionGrade, string> = {
  EXCELLENT: "bg-emerald-50 text-emerald-700",
  GOOD: "bg-blue-50 text-blue-700",
  FAIR: "bg-amber-50 text-amber-700",
  POOR: "bg-orange-50 text-orange-700",
  UNSAFE: "bg-red-50 text-red-700",
};

const conditionLabels: Record<ConditionGrade, string> = {
  EXCELLENT: "Excellent",
  GOOD: "Good",
  FAIR: "Fair",
  POOR: "Poor",
  UNSAFE: "Unsafe",
};

function DeviceDirectoryPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCondition, setSelectedCondition] = useState("ALL");

  const filteredDevices = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return demoDevices.filter((device) => {
      const matchesSearch =
        !search ||
        device.name.toLowerCase().includes(search) ||
        device.description.toLowerCase().includes(search) ||
        device.organisation.toLowerCase().includes(search);

      const matchesCondition =
        selectedCondition === "ALL" ||
        device.conditionGrade === selectedCondition;

      return matchesSearch && matchesCondition;
    });
  }, [searchTerm, selectedCondition]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <Link to="/beneficiary/dashboard" className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Accessibility size={23} />
            </span>
            <span className="text-xl font-bold text-slate-900">
              Access<span className="text-blue-700">Loop</span>
            </span>
          </Link>

          <Link
            to="/beneficiary/dashboard"
            className="text-sm font-semibold text-slate-600 hover:text-blue-700"
          >
            Back to dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <section className="mb-9">
          <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            <Heart size={14} />
            Assistive device directory
          </span>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Find the support you need
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-500 sm:text-base">
            Explore assistive devices listed by verified organisations. Review
            their descriptions and condition information to discover available
            support.
          </p>
        </section>

        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="grid gap-4 md:grid-cols-[1fr_240px]">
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
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search by device or organisation..."
                  className="w-full bg-transparent py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="condition-filter"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Filter by condition
              </label>

              <div className="relative">
                <SlidersHorizontal
                  size={17}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <select
                  id="condition-filter"
                  value={selectedCondition}
                  onChange={(event) => setSelectedCondition(event.target.value)}
                  className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="ALL">All conditions</option>
                  <option value="EXCELLENT">Excellent</option>
                  <option value="GOOD">Good</option>
                  <option value="FAIR">Fair</option>
                  <option value="POOR">Poor</option>
                  <option value="UNSAFE">Unsafe</option>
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
                {filteredDevices.length} demonstration{" "}
                {filteredDevices.length === 1 ? "device" : "devices"} shown
              </p>
            </div>

            <span className="inline-flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              <Filter size={15} />
              Sample listings
            </span>
          </div>

          {filteredDevices.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDevices.map((device) => (
                <article
                  key={device.id}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-900/5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <Accessibility size={25} />
                    </span>

                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${conditionStyles[device.conditionGrade]}`}
                    >
                      {conditionLabels[device.conditionGrade]}
                    </span>
                  </div>

                  <div className="mt-5 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                      {device.category}
                    </p>

                    <h3 className="mt-2 text-lg font-bold text-slate-900">
                      {device.name}
                    </h3>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      {device.description}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <CheckCircle2 size={16} className="text-emerald-600" />
                      {device.organisation}
                    </div>

                    <p className="mt-2 text-xs text-slate-400">
                      Country: {device.countryCode}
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
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <Search size={32} className="mx-auto text-slate-400" />
              <h3 className="mt-4 font-bold text-slate-800">
                No matching devices found
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Try another search term or change your condition filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setSelectedCondition("ALL");
                }}
                className="mt-5 rounded-xl bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-100"
              >
                Clear filters
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default DeviceDirectoryPage;

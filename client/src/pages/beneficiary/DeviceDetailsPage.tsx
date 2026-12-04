import {
  Accessibility,
  ArrowLeft,
  CheckCircle2,
  Heart,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useState } from "react";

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

function DeviceDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [requestMessage, setRequestMessage] = useState("");

  const device = demoDevices.find((item) => item.id === id);

  if (!device) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <Accessibility size={36} className="mx-auto text-slate-400" />
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Device not found
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            This device may no longer be available or the link may be invalid.
          </p>
          <Link
            to="/devices"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <ArrowLeft size={17} />
            Back to devices
          </Link>
        </div>
      </main>
    );
  }

  const handleRequest = () => {
    setRequestMessage(
      "This is a demonstration only. Device requests will be enabled when the backend is connected.",
    );
  };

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
            to="/devices"
            className="text-sm font-semibold text-slate-600 hover:text-blue-700"
          >
            Browse devices
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <Link
          to="/devices"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700"
        >
          <ArrowLeft size={17} />
          Back to device directory
        </Link>

        <div className="mt-7 grid gap-7 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
              <Accessibility size={34} />
            </div>

            <p className="mt-7 text-xs font-bold uppercase tracking-wider text-blue-700">
              {device.category}
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              {device.name}
            </h1>

            <p className="mt-5 text-sm leading-7 text-slate-600">
              {device.description}
            </p>

            <div className="mt-8 border-t border-slate-100 pt-6">
              <h2 className="font-bold text-slate-900">Device condition</h2>

              <span
                className={`mt-3 inline-flex rounded-full px-4 py-2 text-sm font-semibold ${conditionStyles[device.conditionGrade]}`}
              >
                {conditionLabels[device.conditionGrade]}
              </span>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                The condition grade is provided as part of the device listing.
                Contact the supplying organisation for further information
                before arranging a request.
              </p>
            </div>
          </section>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <ShieldCheck size={22} />
                </span>
                <div>
                  <h2 className="font-bold text-slate-900">
                    Providing organisation
                  </h2>
                  <p className="text-xs text-slate-500">Listed provider</p>
                </div>
              </div>

              <h3 className="mt-5 text-lg font-bold text-slate-800">
                {device.organisation}
              </h3>

              <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                <MapPin size={17} />
                Country: {device.countryCode}
              </div>

              <div className="mt-5 flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs leading-5 text-emerald-800">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                Listed as a verified organisation in this demonstration.
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <Heart size={19} className="text-blue-700" />
                <h2 className="font-bold text-slate-900">
                  Interested in this device?
                </h2>
              </div>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                You can express interest in requesting this device. The actual
                request process will be connected to the backend later.
              </p>

              <button
                type="button"
                onClick={handleRequest}
                className="mt-5 w-full rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white transition hover:bg-blue-800"
              >
                Request this device
              </button>

              {requestMessage && (
                <p
                  role="status"
                  className="mt-4 rounded-xl bg-blue-50 p-3 text-sm leading-6 text-blue-800"
                >
                  {requestMessage}
                </p>
              )}
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default DeviceDetailsPage;

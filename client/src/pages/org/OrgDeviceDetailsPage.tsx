import {
  FileText,
  RotateCw,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useState,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import OrganisationLayout from "../../components/OrganisationLayout";
import {
  apiErrorMessage,
  createInspection,
  getOrgDevice,
  type ConditionGrade,
  type CreateInspectionInput,
  type OrgDeviceDetail,
} from "../../lib/api";
import {
  conditionLabels,
  conditionStyles,
  formatDate,
  statusStyles,
} from "../../lib/device-ui";

type InspectionStatus = "PASS" | "FAIL" | "NOT_APPLICABLE";

const checklistItems: Array<{
  key: keyof CreateInspectionInput["checklist"];
  label: string;
}> = [
  { key: "structuralIntegrity", label: "Structural integrity" },
  { key: "wheelsAndBrakes", label: "Wheels and brakes" },
  { key: "cleanliness", label: "Cleanliness" },
  { key: "accessories", label: "Accessories" },
];

/** Device detail within the organisation inventory, with inspection capture. */
export default function OrgDeviceDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [device, setDevice] = useState<OrgDeviceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inspecting, setInspecting] = useState(false);

  const [checklist, setChecklist] = useState<Record<string, InspectionStatus>>(
    {
      structuralIntegrity: "PASS",
      wheelsAndBrakes: "PASS",
      cleanliness: "PASS",
      accessories: "PASS",
    },
  );
  const [conditionGrade, setConditionGrade] = useState<ConditionGrade>("GOOD");
  const [sanitised, setSanitised] = useState(true);
  const [outcome, setOutcome] = useState<"RESTOCK" | "REPAIR" | "RETIRE">(
    "RESTOCK",
  );
  const [notes, setNotes] = useState("");
  const [loanId, setLoanId] = useState("");

  const load = useCallback(async () => {
    const detail = await getOrgDevice(id!);
    return detail;
  }, [id]);

  useEffect(() => {
    if (!id) {
      navigate("/org/inventory", { replace: true });
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    load()
      .then((detail) => {
        if (!active) setDevice(detail);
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
  }, [id, load]);

  const handleChecklist = (key: string, value: InspectionStatus) => {
    setChecklist((current) => ({ ...current, [key]: value }));
  };

  const handleInspect = async () => {
    setInspecting(true);
    setError(null);
    try {
      await createInspection(
        id!,
        {
          conditionGrade,
          sanitised,
          checklist: checklist as CreateInspectionInput["checklist"],
          ...(notes ? { notes } : {}),
          outcome,
          ...(loanId ? { loanId } : {}),
        },
        crypto.randomUUID(),
      );
      setInspecting(false);
      navigate("/org/inventory");
    } catch (cause) {
      setInspecting(false);
      setError(apiErrorMessage(cause));
    }
  };

  if (loading) {
    return (
      <OrganisationLayout>
        <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Device details
          </h1>
          <p className="mt-3 text-sm text-slate-500">Loading…</p>
        </div>
      </OrganisationLayout>
    );
  }

  if (!device) {
    return (
      <OrganisationLayout>
        <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error ?? "Device not found."}
          </div>
          <p className="mt-4">
            <Link to="/org/inventory" className="text-sm font-semibold text-blue-700 hover:underline">
              Back to inventory
            </Link>
          </p>
        </div>
      </OrganisationLayout>
    );
  }

  const gradeStyle = conditionStyles[device.conditionGrade];
  const statusStyle = statusStyles[device.status as string];

  return (
    <OrganisationLayout>
      <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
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
            <Link
              to="/org/inventory"
              className="text-sm font-semibold text-blue-700 hover:underline"
            >
              Back to inventory
            </Link>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
              {device.name}
            </h1>
            <p className="mt-3 text-sm text-slate-500">
              {device.assetTag} &middot; {device.category.name}
            </p>
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() =>
                load().then((detail) => setDevice(detail))
              }
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RotateCw size={16} /> Refresh
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
              Device
            </h2>
            <dl className="space-y-3 text-sm text-slate-600">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500">Asset tag</dt>
                <dd className="font-mono font-semibold text-slate-900">
                  {device.assetTag}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500">Category</dt>
                <dd>{device.category.name}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500">Condition grade</dt>
                <dd>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${gradeStyle}`}
                  >
                    {conditionLabels[device.conditionGrade]}
                  </span>
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500">Status</dt>
                <dd>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle} `}
                  >
                    {device.status}
                  </span>
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500">Organisation</dt>
                <dd>{device.organisation.name}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500">Added</dt>
                <dd>{formatDate(device.createdAt)}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
              Record inspection
            </h2>
            <p className="mb-4 text-sm text-slate-500">
              Capture the condition checklist and the resulting inventory
              transition.
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                handleInspect();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Post-inspection condition grade
                </label>
                <select
                  value={conditionGrade}
                  onChange={(event) =>
                    setConditionGrade(event.target.value as ConditionGrade)
                  }
                  className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  {Object.entries(conditionLabels).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {checklistItems.map((item) => (
                  <div key={item.key}>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {item.label}
                    </label>
                    <div className="flex gap-2">
                      {["PASS", "FAIL", "NOT_APPLICABLE"].map((value) => (
                        <label
                          key={value}
                          className="flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm cursor-pointer transition"
                          aria-pressed={checklist[item.key] === value}
                        >
                          <input
                            type="radio"
                            name={`checklist-${item.key}`}
                            value={value}
                            checked={checklist[item.key] === value}
                            onChange={() => handleChecklist(item.key, value as InspectionStatus)}
                            className="appearance-none"
                          />
                          {value}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={sanitised}
                      onChange={(event) => setSanitised(event.target.checked)}
                      className="appearance-none"
                    />
                    Sanitised
                  </label>
                </div>
                <div>
                  <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Outcome
                  </label>
                  <select
                    value={outcome}
                    onChange={(event) =>
                      setOutcome(event.target.value as "RESTOCK" | "REPAIR" | "RETIRE")
                    }
                    className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  >
                    <option value="RESTOCK">Restock (available)</option>
                    <option value="REPAIR">Send to repair</option>
                    <option value="RETIRE">Retire device</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Notes (optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Observations from the inspection"
                  className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Related loan (optional)
                </label>
                <input
                  value={loanId}
                  onChange={(event) => setLoanId(event.target.value)}
                  placeholder="Loan UUID"
                  className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={inspecting}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <FileText size={16} /> {inspecting ? "Recording…" : "Record inspection"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </OrganisationLayout>
  );
}

import {
  ArrowLeft,
  CheckCircle2,
  Heart,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import AsyncState from "../../components/AsyncState";
import BeneficiaryLayout from "../../components/BeneficiaryLayout";
import DeviceIcon from "../../components/DeviceIcon";
import {
  apiErrorMessage,
  createRequest,
  getDevice,
  grantHealthDataConsent,
  newIdempotencyKey,
  type DeviceDetail,
} from "../../lib/api";
import { conditionLabels, conditionStyles } from "../../lib/device-ui";

/** Builds a datetime-local value offset from now by the given days. */
function toLocalInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultWindow(): { start: string; due: string } {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(9, 0, 0, 0);
  const due = new Date(start);
  due.setDate(due.getDate() + 3);
  return { start: toLocalInput(start), due: toLocalInput(due) };
}

/** Live device detail view with a working request workflow. */
export default function DeviceDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [device, setDevice] = useState<DeviceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const initial = defaultWindow();
  const [startsAt, setStartsAt] = useState(initial.start);
  const [dueAt, setDueAt] = useState(initial.due);
  const [justification, setJustification] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    if (!id) {
      setError("Invalid device link.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    getDevice(id)
      .then((result) => {
        if (active) setDevice(result);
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
  }, [id]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!device || submitting) return;
    setSubmitError(null);

    const start = new Date(startsAt);
    const due = new Date(dueAt);
    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(due.getTime()) ||
      due <= start
    ) {
      setSubmitError("Choose a valid period with the due date after the start.");
      return;
    }

    setSubmitting(true);
    try {
      await grantHealthDataConsent();
      await createRequest(
        {
          deviceId: device.id,
          requestedStartsAt: start.toISOString(),
          requestedDueAt: due.toISOString(),
          justification: justification.trim() || undefined,
        },
        newIdempotencyKey(),
      );
      setSuccess(true);
    } catch (cause) {
      setSubmitError(apiErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BeneficiaryLayout>
      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <Link
          to="/devices"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700"
        >
          <ArrowLeft size={17} />
          Back to device directory
        </Link>

        <div className="mt-7">
          <AsyncState
            loading={loading}
            error={error}
            empty={!loading && !error && !device}
            emptyTitle="Device not found"
            emptyMessage="This device may no longer be available or the link is invalid."
          >
            {device && (
              <div className="grid gap-7 lg:grid-cols-[1.2fr_0.8fr]">
                <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                    <DeviceIcon categoryName={device.category.name} size={34} />
                  </div>

                  <p className="mt-7 text-xs font-bold uppercase tracking-wider text-blue-700">
                    {device.category.name}
                  </p>
                  <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                    {device.name}
                  </h1>
                  <p className="mt-5 whitespace-pre-line text-sm leading-7 text-slate-600">
                    {device.description ?? "No description provided."}
                  </p>

                  <div className="mt-8 border-t border-slate-100 pt-6">
                    <h2 className="font-bold text-slate-900">Device condition</h2>
                    <span
                      className={`mt-3 inline-flex rounded-full px-4 py-2 text-sm font-semibold ${conditionStyles[device.conditionGrade]}`}
                    >
                      {conditionLabels[device.conditionGrade]}
                    </span>
                    <p className="mt-3 text-sm leading-6 text-slate-500">
                      The condition grade is provided as part of the device
                      listing. Contact the supplying organisation for further
                      information before arranging a request.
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
                      {device.organisation.name}
                    </h3>
                    <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                      <MapPin size={17} />
                      Country: {device.organisation.countryCode}
                    </div>
                    <div className="mt-5 flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs leading-5 text-emerald-800">
                      <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                      Listed by a verified organisation.
                    </div>
                  </section>

                  <section className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex items-center gap-2">
                      <Heart size={19} className="text-blue-700" />
                      <h2 className="font-bold text-slate-900">
                        Request this device
                      </h2>
                    </div>

                    {success ? (
                      <div
                        role="status"
                        className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-800"
                      >
                        <p className="font-semibold">Request submitted.</p>
                        <p className="mt-1">
                          You can follow its progress in your requests.
                        </p>
                        <Link
                          to="/beneficiary/requests"
                          className="mt-3 inline-flex items-center gap-2 font-semibold text-emerald-700 hover:text-emerald-800"
                        >
                          View my requests
                        </Link>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                        <div>
                          <label
                            htmlFor="startsAt"
                            className="mb-1.5 block text-sm font-semibold text-slate-700"
                          >
                            Start date
                          </label>
                          <input
                            id="startsAt"
                            type="datetime-local"
                            value={startsAt}
                            onChange={(event) => setStartsAt(event.target.value)}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="dueAt"
                            className="mb-1.5 block text-sm font-semibold text-slate-700"
                          >
                            Due date
                          </label>
                          <input
                            id="dueAt"
                            type="datetime-local"
                            value={dueAt}
                            onChange={(event) => setDueAt(event.target.value)}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="justification"
                            className="mb-1.5 block text-sm font-semibold text-slate-700"
                          >
                            Justification (optional)
                          </label>
                          <textarea
                            id="justification"
                            value={justification}
                            onChange={(event) =>
                              setJustification(event.target.value)
                            }
                            rows={3}
                            maxLength={2000}
                            placeholder="Briefly describe how this device will help you."
                            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                          />
                          <p className="mt-1 text-xs text-slate-400">
                            Submitting grants health-data processing consent for
                            this request.
                          </p>
                        </div>

                        {submitError && (
                          <p
                            role="alert"
                            className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
                          >
                            {submitError}
                          </p>
                        )}

                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"
                        >
                          {submitting ? "Submitting…" : "Request this device"}
                        </button>
                      </form>
                    )}
                  </section>
                </aside>
              </div>
            )}
          </AsyncState>
        </div>
      </div>
    </BeneficiaryLayout>
  );
}
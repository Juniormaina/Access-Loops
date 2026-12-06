import { Save, UserRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import AsyncState from "../../components/AsyncState";
import BeneficiaryLayout from "../../components/BeneficiaryLayout";
import { useAuth } from "../../context/AuthContext";
import { apiErrorMessage, updateMe } from "../../lib/api";
import { formatDate } from "../../lib/device-ui";

/** Self-service profile view backed by GET/PATCH /users/me. */
export default function MyProfilePage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (user) setFullName(user.fullName);
  }, [user]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setError(null);
    setNotice("");

    const trimmed = fullName.trim();
    if (!trimmed) {
      setError("Please enter your full name.");
      return;
    }

    setSaving(true);
    try {
      await updateMe(trimmed);
      await refreshUser();
      setNotice("Your profile has been updated.");
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BeneficiaryLayout>
      <div className="mx-auto max-w-2xl px-5 py-10 sm:px-8">
        <section className="mb-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            <UserRound size={14} />
            Your account
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
            My profile
          </h1>
          <p className="mt-3 text-sm leading-7 text-slate-500">
            Review and update your account details.
          </p>
        </section>

        <AsyncState
          loading={false}
          error={null}
          empty={!user}
          emptyTitle="Profile unavailable"
          emptyMessage="We could not load your profile. Please log in again."
        >
          {user && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Email
                    </dt>
                    <dd className="mt-1 text-sm text-slate-800">{user.email}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Role
                    </dt>
                    <dd className="mt-1 text-sm text-slate-800">
                      {user.platformRole === "ADMIN" ? "Platform admin" : "User"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Status
                    </dt>
                    <dd className="mt-1 text-sm text-slate-800">{user.status}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Member since
                    </dt>
                    <dd className="mt-1 text-sm text-slate-800">
                      {formatDate(user.createdAt)}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="fullName"
                      className="mb-2 block text-sm font-semibold text-slate-700"
                    >
                      Full name
                    </label>
                    <input
                      id="fullName"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      maxLength={120}
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
                    >
                      {error}
                    </p>
                  )}
                  {notice && (
                    <p
                      role="status"
                      className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700"
                    >
                      {notice}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Save size={17} />
                    {saving ? "Saving…" : "Save changes"}
                  </button>
                </form>
              </section>
            </div>
          )}
        </AsyncState>
      </div>
    </BeneficiaryLayout>
  );
}
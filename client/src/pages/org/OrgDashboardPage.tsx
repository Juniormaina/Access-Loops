import { Building2, ClipboardList, Truck, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import OrganisationLayout from "../../components/OrganisationLayout";
import { useAuth } from "../../context/AuthContext";
import {
  listOrgDevices,
  listOrgLoans,
  listOrgRequests,
  apiErrorMessage,
  type OrgDevice,
  type OrgLoan,
  type OrgRequest,
} from "../../lib/api";

type StatCard = {
  title: string;
  value: string;
  icon: React.ComponentType<{ size?: number }>;
  href: string;
};

/** Organisation dashboard: inventory, pending requests and active loans at a glance. */
export default function OrgDashboardPage() {
  const [devices, setDevices] = useState<OrgDevice[]>([]);
  const [requests, setRequests] = useState<OrgRequest[]>([]);
  const [loans, setLoans] = useState<OrgLoan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { user } = useAuth();
  const isOrgAdmin = user?.memberships?.some(
    (membership) =>
      membership.organisationId === user.activeOrganisationId &&
      membership.role === "ORG_ADMIN",
  ) ?? false;

  const stats: StatCard[] = [
    {
      title: "Devices in inventory",
      value: String(devices.length),
      icon: Building2,
      href: "/org/inventory",
    },
    {
      title: "Requests awaiting decision",
      value: String(
        requests.filter((r) => r.status === "PENDING").length,
      ),
      icon: ClipboardList,
      href: "/org/requests",
    },
    {
      title: "Active loans",
      value: String(loans.filter((l) => l.status === "ACTIVE").length),
      icon: Truck,
      href: "/org/loans",
    },
    {
      title: "Overdue loans",
      value: String(loans.filter((l) => l.overdue).length),
      icon: Users,
      href: "/org/loans?overdue=true",
    },
    ...(isOrgAdmin
      ? [{
          title: "Organisation members",
          value: "Manage",
          icon: Users,
          href: "/org/members",
        }]
      : []),
  ];

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      listOrgDevices(),
      listOrgRequests({ status: "PENDING" }),
      listOrgLoans(),
    ])
      .then(([devicePage, requestPage, loanPage]) => {
        if (!active) return;
        setDevices(devicePage);
        setRequests(requestPage.items);
        setLoans(loanPage.items);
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
  }, []);

  const handleOpen = (href: string) => () => navigate(href);

  if (loading) {
    return (
      <OrganisationLayout>
        <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Organisation dashboard
          </h1>
          <p className="mt-3 text-sm text-slate-500">Loading…</p>
        </div>
      </OrganisationLayout>
    );
  }

  return (
    <OrganisationLayout>
      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}
        <div className="flex flex-col gap-4 sm:flex-row sm:gap-4">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:self-start">
            Organisation dashboard
          </h1>
          <p className="mt-2 sm:mt-0 sm:self-center text-sm text-slate-500">
            Manage your organisation's assistive-device inventory and loans.
          </p>
        </div>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <a
              key={stat.title}
              href={stat.href}
              onClick={handleOpen(stat.href)}
              className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-300 hover:shadow-sm transition"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    {stat.title}
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {stat.value}
                  </p>
                </div>
                <span className="text-slate-400">
                  <stat.icon size={20} />
                </span>
              </div>
            </a>
          ))}
        </section>

        <section className="mt-10">
          <h2 className="mb-4 text-xl font-semibold text-slate-900">
            Quick actions
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <a
              href="/org/inventory"
              onClick={handleOpen("/org/inventory")}
              className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Browse inventory
            </a>
            <a
              href="/org/requests"
              onClick={handleOpen("/org/requests")}
              className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Decide requests
            </a>
            <a
              href="/org/loans"
              onClick={handleOpen("/org/loans")}
              className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Manage loans
            </a>
            {isOrgAdmin && (
              <a
                href="/org/members"
                onClick={handleOpen("/org/members")}
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Manage members
              </a>
            )}
          </div>
        </section>
      </div>
    </OrganisationLayout>
  );
}

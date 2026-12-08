import { Link } from "react-router-dom";
import {
  Activity,
  Building2,
  Shield,
  Users,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

// Full class names so Tailwind can see them (it cannot detect `bg-${color}-100`).
const TONES = {
  blue: "bg-blue-100 text-blue-600 group-hover:bg-blue-200",
  green: "bg-green-100 text-green-600 group-hover:bg-green-200",
  purple: "bg-purple-100 text-purple-600 group-hover:bg-purple-200",
  red: "bg-red-100 text-red-600 group-hover:bg-red-200",
} as const;

const stats = [
  { label: "Audit Logs", icon: Activity, path: "/admin/audit-logs", color: "blue" },
  { label: "Users", icon: Users, path: "/admin/users", color: "green" },
  { label: "Organisations", icon: Building2, path: "/admin/organisations", color: "purple" },
  { label: "Platform Security", icon: Shield, path: "/admin/audit-logs?verify=true", color: "red" },
] as const;

export default function AdminDashboardPage() {
  const { user } = useAuth();

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">Platform Admin Dashboard</h1>
        <p className="mt-1 text-slate-500">
          Welcome back, {user?.fullName ?? "Admin"}. Overview of platform-wide operations.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, icon: Icon, path, color }) => (
          <Link
            key={label}
            to={path}
            className="group flex flex-col items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 transition"
          >
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-xl transition ${TONES[color]}`}
            >
              <Icon size={24} />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">{label}</p>
              <p className="text-xs text-slate-400">View and manage</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-slate-900">Quick Actions</h2>
        <p className="mt-2 text-sm text-slate-500">
          Common administrative tasks for platform oversight.
        </p>
        <div className="mt-6 flex flex-wrap gap-4">
          <Link
            to="/admin/audit-logs"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            <Activity size={16} />
            Review Audit Logs
          </Link>
          <Link
            to="/admin/users"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            <Users size={16} />
            Manage Users
          </Link>
          <Link
            to="/admin/organisations"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            <Building2 size={16} />
            Verify Organisations
          </Link>
        </div>
      </div>
    </div>
  );
}
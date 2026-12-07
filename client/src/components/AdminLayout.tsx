import {
  Activity,
  Building2,
  Home,
  LogOut,
  Menu,
  Shield,
  Users,
  X,
} from "lucide-react";
import LoopMark from "./LoopMark";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const navigation = [
  { label: "Dashboard", path: "/admin/dashboard", icon: Home },
  { label: "Audit Logs", path: "/admin/audit-logs", icon: Activity },
  { label: "Users", path: "/admin/users", icon: Users },
  { label: "Organisations", path: "/admin/organisations", icon: Building2 },
];

/** Sidebar shell shared by every platform admin workspace page. */
export default function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const wasSidebarOpen = useRef(false);

  useEffect(() => {
    if (isSidebarOpen) {
      wasSidebarOpen.current = true;
      sidebarRef.current
        ?.querySelector<HTMLElement>("a[href], button:not([disabled])")
        ?.focus();
    } else if (wasSidebarOpen.current) {
      menuButtonRef.current?.focus();
      wasSidebarOpen.current = false;
    }
  }, [isSidebarOpen]);

  useEffect(() => {
    if (!isSidebarOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsSidebarOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSidebarOpen]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 lg:hidden">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-700 text-white">
            <LoopMark size={22} />
          </span>
          <span className="text-lg font-bold text-slate-900">
            Access<span className="text-purple-700">Loop</span>
          </span>
        </Link>

        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
          aria-label={isSidebarOpen ? "Close menu" : "Open menu"}
          aria-expanded={isSidebarOpen}
        >
          {isSidebarOpen ? <X size={23} /> : <Menu size={23} />}
        </button>
      </header>

      <div className="flex min-h-screen">
        <aside
          ref={sidebarRef}
          className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:z-auto lg:translate-x-0 ${
            isSidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex h-20 items-center justify-between border-b border-slate-100 px-6">
            <Link to="/" className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-700 text-white">
                <LoopMark size={24} />
              </span>
              <span className="text-xl font-bold text-slate-900">
                Access<span className="text-purple-700">Loop</span>
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
              aria-label="Close navigation"
            >
              <X size={21} />
            </button>
          </div>

          <div className="px-5 py-7">
            <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Platform Admin
            </p>

            <nav aria-label="Platform admin navigation" className="space-y-2">
              {navigation.map(({ label, path, icon: Icon }) => {
                const isActive = location.pathname === path;
                return (
                  <Link
                    key={label}
                    to={path}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setIsSidebarOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                      isActive
                        ? "bg-purple-50 text-purple-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-purple-700"
                    }`}
                  >
                    <Icon size={19} />
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="mt-auto border-t border-slate-100 p-5">
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-100 text-purple-700">
                <Shield size={20} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800">
                  {user?.fullName ?? "Admin"}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {user?.email ?? "Signed in"}
                </p>
                <p className="truncate text-xs text-purple-600 font-medium">
                  Platform ADMIN
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="mt-3 flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-purple-700 disabled:opacity-60"
            >
              <LogOut size={18} />
              {isLoggingOut ? "Logging out…" : "Log out"}
            </button>
          </div>
        </aside>

        {isSidebarOpen && (
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          />
        )}

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
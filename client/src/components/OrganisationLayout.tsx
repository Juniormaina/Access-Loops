import {
  Building2,
  ClipboardList,
  Home,
  LogOut,
  Menu,
  Search,
  Settings,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import LoopMark from "./LoopMark";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  apiErrorMessage,
  switchOrganisation,
} from "../lib/api";

type OrgNavigationItem = {
  label: string;
  path: string;
  icon: React.ComponentType<{ size?: number }>;
  roles: ("ORG_ADMIN" | "ORG_STAFF")[];
};

const navigation: OrgNavigationItem[] = [
  { label: "Dashboard", path: "/org/dashboard", icon: Home, roles: ["ORG_ADMIN", "ORG_STAFF"] },
  { label: "Inventory", path: "/org/inventory", icon: Search, roles: ["ORG_ADMIN", "ORG_STAFF"] },
  { label: "Requests to decide", path: "/org/requests", icon: ClipboardList, roles: ["ORG_ADMIN", "ORG_STAFF"] },
  { label: "Loans", path: "/org/loans", icon: Truck, roles: ["ORG_ADMIN", "ORG_STAFF"] },
  { label: "Members", path: "/org/members", icon: UserRound, roles: ["ORG_ADMIN"] },
  { label: "Organisation", path: "/org/settings", icon: Settings, roles: ["ORG_ADMIN", "ORG_STAFF"] },
];

/** Sidebar shell shared by every organisation workspace page. */
export default function OrganisationLayout({
  children,
}: {
  children: ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, refreshUser } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [switchingOrg, setSwitchingOrg] = useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const wasSidebarOpen = useRef(false);

  const memberships = useMemo(
    () => (user?.memberships ?? []).filter((m) => m.name),
    [user],
  );
  const activeMembership = useMemo(
    () =>
      memberships.find(
        (m) => m.organisationId === user?.activeOrganisationId,
      ) ?? memberships[0],
    [user, memberships],
  );
  const canSwitchOrg = memberships.length > 1;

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

  const activeRole = useMemo(
    () =>
      activeMembership?.role === "ORG_ADMIN" ? "ORG_ADMIN" : ("ORG_STAFF" as const),
    [activeMembership],
  );

  const visibleNavigation = useMemo(
    () =>
      navigation.filter((item) => item.roles.includes(activeRole)),
    [activeRole],
  );

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleSwitchOrg = async (organisationId: string) => {
    setSwitchingOrg(true);
    try {
      await switchOrganisation(organisationId);
      await refreshUser();
      navigate("/org/dashboard", { replace: true });
    } catch (cause) {
      alert(apiErrorMessage(cause));
    } finally {
      setSwitchingOrg(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 lg:hidden">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white">
            <LoopMark size={22} />
          </span>
          <span className="text-lg font-bold text-slate-900">
            Access<span className="text-blue-700">Loop</span>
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
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
                <LoopMark size={24} />
              </span>
              <span className="text-xl font-bold text-slate-900">
                Access<span className="text-blue-700">Loop</span>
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
              Workspace
            </p>

            <nav aria-label="Organisation navigation" className="space-y-2">
              {visibleNavigation.map(({ label, path, icon: Icon }) => {
                const isActive = location.pathname === path;
                return (
                  <Link
                    key={label}
                    to={path}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setIsSidebarOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                      isActive
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-blue-700"
                    }`}
                  >
                    <Icon size={19} />
                    {label}
                  </Link>
                );
              })}
            </nav>

            {canSwitchOrg && (
              <div className="mt-6 mb-4 px-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Switch organisation
                </p>
                <div className="mt-2 space-y-2">
                  {memberships.map((membership) => (
                    <button
                      key={membership.organisationId}
                      type="button"
                      disabled={membership.organisationId === activeMembership?.organisationId || switchingOrg}
                      onClick={() => handleSwitchOrg(membership.organisationId)}
                      className={`flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm transition ${
                        membership.organisationId === activeMembership?.organisationId
                          ? "bg-blue-50 text-blue-700 font-semibold"
                          : "text-slate-600 hover:bg-slate-50"
                      } disabled:opacity-60`}
                    >
                      <Building2 size={16} />
                      <span className="min-w-0 truncate">{membership.name}</span>
                      <span className="ml-auto text-xs font-semibold text-slate-400">
                        {membership.role}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-auto border-t border-slate-100 p-5">
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                <UserRound size={20} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800">
                  {user?.fullName ?? "Staff"}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {user?.email ?? "Signed in"}
                </p>
                {activeMembership && (
                  <p className="truncate text-xs text-slate-500">
                    {activeMembership.name} &middot; {activeMembership.role}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="mt-3 flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-blue-700 disabled:opacity-60"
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

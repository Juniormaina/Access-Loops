import {
  Accessibility,
  ArrowRight,
  Bell,
  ClipboardList,
  Heart,
  Home,
  Menu,
  Search,
  Settings,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

const navigation = [
  { label: "Dashboard", path: "/beneficiary/dashboard", icon: Home },
  { label: "Browse devices", path: "/devices", icon: Search },
  { label: "My requests", path: "/beneficiary/requests", icon: ClipboardList },
  { label: "My profile", path: "/beneficiary/profile", icon: UserRound },
];

function BeneficiaryDashboard() {
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const wasSidebarOpen = useRef(false);

  // Move keyboard focus into the sidebar when it opens
  // and return focus to the menu button when it closes.
  useEffect(() => {
    if (isSidebarOpen) {
      wasSidebarOpen.current = true;

      const firstFocusable = sidebarRef.current?.querySelector<HTMLElement>(
        "a[href], button:not([disabled])",
      );

      firstFocusable?.focus();
    } else if (wasSidebarOpen.current) {
      menuButtonRef.current?.focus();
      wasSidebarOpen.current = false;
    }
  }, [isSidebarOpen]);

  // Allow users to close the mobile sidebar with Escape.
  useEffect(() => {
    if (!isSidebarOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSidebarOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSidebarOpen]);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 lg:hidden">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white">
            <Accessibility size={22} />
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
        {/* Sidebar */}
        <aside
          ref={sidebarRef}
          className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:z-auto lg:translate-x-0 ${
            isSidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex h-20 items-center justify-between border-b border-slate-100 px-6">
            <Link to="/" className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
                <Accessibility size={24} />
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

            <nav aria-label="Beneficiary navigation" className="space-y-2">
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
          </div>

          <div className="mt-auto border-t border-slate-100 p-5">
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                <UserRound size={20} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800">
                  Beneficiary
                </p>
                <p className="text-xs text-slate-500">Demo account</p>
              </div>
            </div>
            <Link
              to="/"
              className="mt-4 block px-3 text-sm font-medium text-slate-500 hover:text-blue-700"
            >
              Return to AccessLoop home
            </Link>
          </div>
        </aside>

        {/* Mobile sidebar backdrop */}
        {isSidebarOpen && (
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          />
        )}

        {/* Main content */}
        <main className="min-w-0 flex-1">
          <header className="hidden h-20 items-center justify-between border-b border-slate-200 bg-white px-8 lg:flex">
            <div>
              <p className="text-sm text-slate-500">Beneficiary workspace</p>
              <p className="font-semibold text-slate-800">
                Your AccessLoop dashboard
              </p>
            </div>

            <button
              type="button"
              aria-label="Notifications"
              className="rounded-xl border border-slate-200 p-3 text-slate-600 hover:bg-slate-50"
            >
              <Bell size={19} />
            </button>
          </header>

          <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:py-10">
            {/* Welcome section */}
            <section className="overflow-hidden rounded-2xl bg-gradient-to-r from-blue-700 to-indigo-700 p-7 text-white sm:p-10">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-blue-50">
                  <Heart size={14} />
                  Welcome to your workspace
                </span>

                <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
                  Welcome to AccessLoop
                </h1>

                <p className="mt-4 max-w-xl text-sm leading-7 text-blue-100 sm:text-base">
                  Find assistive devices, explore available support and take the
                  next step towards greater independence.
                </p>

                <Link
                  to="/devices"
                  className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
                >
                  Explore devices
                  <ArrowRight size={18} />
                </Link>
              </div>
            </section>

            {/* Quick actions */}
            <section className="mt-10">
              <div className="mb-5">
                <h2 className="text-xl font-bold text-slate-900">
                  Quick actions
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Where would you like to go next?
                </p>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <Link
                  to="/devices"
                  className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-900/5"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Search size={23} />
                  </span>
                  <h3 className="mt-5 text-lg font-bold text-slate-900">
                    Find assistive devices
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Browse devices provided by verified organisations and
                    discover options that may meet your needs.
                  </p>
                  <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-700">
                    Browse devices
                    <ArrowRight
                      size={17}
                      className="transition group-hover:translate-x-1"
                    />
                  </span>
                </Link>

                <Link
                  to="/beneficiary/requests"
                  className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-900/5"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                    <ClipboardList size={23} />
                  </span>
                  <h3 className="mt-5 text-lg font-bold text-slate-900">
                    Track your requests
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Visit your requests area to follow the progress of device
                    requests when that feature is connected.
                  </p>
                  <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-indigo-700">
                    View requests
                    <ArrowRight
                      size={17}
                      className="transition group-hover:translate-x-1"
                    />
                  </span>
                </Link>
              </div>
            </section>

            {/* Getting started */}
            <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Settings size={21} />
                </span>
                <div>
                  <h2 className="font-bold text-slate-900">
                    Getting started with AccessLoop
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Start by exploring the device directory. You can review
                    device descriptions, condition information and the
                    organisations providing them.
                  </p>
                  <Link
                    to="/devices"
                    className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-800"
                  >
                    Discover available devices
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

export default BeneficiaryDashboard;

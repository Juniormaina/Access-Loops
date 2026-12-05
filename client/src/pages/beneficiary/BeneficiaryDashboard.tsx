import {
  ArrowRight,
  ClipboardList,
  Heart,
  Search,
} from "lucide-react";
import { Link } from "react-router-dom";
import BeneficiaryLayout from "../../components/BeneficiaryLayout";
import { useAuth } from "../../context/AuthContext";

/** Beneficiary landing workspace with live account greeting. */
export default function BeneficiaryDashboard() {
  const { user } = useAuth();
  const firstName = user?.fullName?.split(" ")[0] ?? "there";

  return (
    <BeneficiaryLayout>
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:py-10">
        <section className="overflow-hidden rounded-2xl bg-gradient-to-r from-blue-700 to-indigo-700 p-7 text-white sm:p-10">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-blue-50">
              <Heart size={14} />
              Welcome to your workspace
            </span>

            <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
              Welcome back, {firstName}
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

        <section className="mt-10">
          <div className="mb-5">
            <h2 className="text-xl font-bold text-slate-900">Quick actions</h2>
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
                Browse devices provided by verified organisations and discover
                options that may meet your needs.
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
                Follow the progress of the device requests you have submitted
                and review their current status.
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
      </div>
    </BeneficiaryLayout>
  );
}
import {
  Accessibility,
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  ShieldCheck,
  Stethoscope,
  Users,
  Ear,
  Eye,
  FileText,
  Wrench,
} from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

function LandingPage() {
  return (
    <>
      <Navbar />

      <main>
        {/* Hero section */}
        <section className="overflow-hidden bg-gradient-to-br from-blue-50 via-white to-indigo-50">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 md:grid-cols-2 md:py-28">
            <div>
              <span className="mb-6 inline-flex items-center gap-2 rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-800">
                <HeartHandshake size={17} aria-hidden="true" />
                Assistive technology for everyone
              </span>

              <h1 className="max-w-xl text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                Breaking barriers to{" "}
                <span className="text-blue-700">assistive technology.</span>
              </h1>

              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
                AccessLoop connects people who need assistive devices with
                organisations that provide them. Find, borrow, rent and maintain
                the support you need to live more independently.
              </p>

              <div className="mt-9 flex flex-col gap-4 sm:flex-row">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-7 py-3.5 font-semibold text-white shadow-lg shadow-blue-700/20 transition hover:bg-blue-800"
                >
                  Get started
                  <ArrowRight size={19} aria-hidden="true" />
                </Link>

                <Link
                  to="/login"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-7 py-3.5 font-semibold text-slate-700 transition hover:border-blue-700 hover:text-blue-700"
                >
                  Log in
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-600">
                <span className="flex items-center gap-2">
                  <CheckCircle2
                    size={17}
                    className="text-green-600"
                    aria-hidden="true"
                  />
                  Accessible solutions
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2
                    size={17}
                    className="text-green-600"
                    aria-hidden="true"
                  />
                  Trusted providers
                </span>
              </div>
            </div>

            <div className="relative">
              <div className="absolute -inset-5 rounded-3xl bg-blue-200/40 blur-2xl" />
              <img
                src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1000&q=85"
                alt="Healthcare professional supporting a patient"
                className="relative h-80 w-full rounded-3xl object-cover shadow-2xl sm:h-96"
              />
              <div className="absolute -bottom-5 left-4 rounded-2xl bg-white p-4 shadow-xl sm:left-8">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-100 text-green-700">
                    <HeartHandshake size={24} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-bold text-slate-900">
                      Access made easier
                    </p>
                    <p className="text-sm text-slate-500">
                      Connecting needs with solutions
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* About section */}
        <section id="about" className="scroll-mt-24 px-6 py-20">
          <div className="mx-auto max-w-4xl text-center">
            <span className="text-sm font-bold uppercase tracking-widest text-blue-700">
              About AccessLoop
            </span>

            <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Everyone deserves access to the tools that support independence.
            </h2>

            <p className="mt-6 text-lg leading-8 text-slate-600">
              For many people, the cost and limited availability of assistive
              technology create barriers to mobility, communication, education
              and everyday life. AccessLoop helps bridge that gap by connecting
              beneficiaries with hospitals, rehabilitation centres, NGOs,
              suppliers and verified repair providers.
            </p>
          </div>

          <div className="mx-auto mt-14 grid max-w-5xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-7">
              <Users size={30} className="text-blue-700" aria-hidden="true" />
              <h3 className="mt-5 text-lg font-bold text-slate-900">
                People first
              </h3>
              <p className="mt-2 leading-7 text-slate-600">
                Helping individuals and families find assistive devices suited
                to their needs.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-7">
              <ShieldCheck
                size={30}
                className="text-blue-700"
                aria-hidden="true"
              />
              <h3 className="mt-5 text-lg font-bold text-slate-900">
                Trusted connections
              </h3>
              <p className="mt-2 leading-7 text-slate-600">
                Connecting beneficiaries with organisations and service
                providers.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:col-span-2 lg:col-span-1">
              <HeartHandshake
                size={30}
                className="text-blue-700"
                aria-hidden="true"
              />
              <h3 className="mt-5 text-lg font-bold text-slate-900">
                Affordable access
              </h3>
              <p className="mt-2 leading-7 text-slate-600">
                Supporting borrowing, rental and maintenance coordination to
                reduce access barriers.
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className="scroll-mt-24 bg-slate-50 px-6 py-20"
        >
          <div className="mx-auto max-w-7xl">
            <div className="mx-auto max-w-2xl text-center">
              <span className="text-sm font-bold uppercase tracking-widest text-blue-700">
                Simple process
              </span>
              <h2 className="mt-4 text-3xl font-bold text-slate-900 sm:text-4xl">
                How AccessLoop works
              </h2>
              <p className="mt-4 leading-7 text-slate-600">
                We make it easier to discover assistive devices and connect with
                the organisations that can help.
              </p>
            </div>

            <div className="mt-14 grid gap-8 md:grid-cols-3">
              <div className="rounded-2xl bg-white p-8 shadow-sm">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-lg font-bold text-blue-700">
                  01
                </span>
                <h3 className="mt-6 text-xl font-bold text-slate-900">
                  Create an account
                </h3>
                <p className="mt-3 leading-7 text-slate-600">
                  Register to access the platform and explore available
                  assistive technology.
                </p>
              </div>

              <div className="rounded-2xl bg-white p-8 shadow-sm">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-lg font-bold text-blue-700">
                  02
                </span>
                <h3 className="mt-6 text-xl font-bold text-slate-900">
                  Find a device
                </h3>
                <p className="mt-3 leading-7 text-slate-600">
                  Explore device listings and identify options that match your
                  needs.
                </p>
              </div>

              <div className="rounded-2xl bg-white p-8 shadow-sm">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-lg font-bold text-blue-700">
                  03
                </span>
                <h3 className="mt-6 text-xl font-bold text-slate-900">
                  Request support
                </h3>
                <p className="mt-3 leading-7 text-slate-600">
                  Submit a request and connect with the relevant provider for
                  assistance.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Assistive devices */}
        <section id="devices" className="scroll-mt-24 px-6 py-20">
          <div className="mx-auto max-w-7xl">
            <div className="mx-auto max-w-2xl text-center">
              <span className="text-sm font-bold uppercase tracking-widest text-blue-700">
                Explore support options
              </span>
              <h2 className="mt-4 text-3xl font-bold text-slate-900 sm:text-4xl">
                Assistive devices that make a difference
              </h2>
              <p className="mt-4 leading-7 text-slate-600">
                Discover different categories of assistive technology supported
                by the AccessLoop network.
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 p-7 transition hover:-translate-y-1 hover:shadow-lg">
                <Accessibility
                  size={34}
                  className="text-blue-700"
                  aria-hidden="true"
                />
                <h3 className="mt-5 font-bold text-slate-900">Mobility aids</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Wheelchairs, crutches and walking frames.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-7 transition hover:-translate-y-1 hover:shadow-lg">
                <Ear size={34} className="text-blue-700" aria-hidden="true" />
                <h3 className="mt-5 font-bold text-slate-900">
                  Hearing support
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Hearing aids and communication support devices.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-7 transition hover:-translate-y-1 hover:shadow-lg">
                <Eye size={34} className="text-blue-700" aria-hidden="true" />
                <h3 className="mt-5 font-bold text-slate-900">Visual aids</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Magnifiers and other vision assistance tools.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-7 transition hover:-translate-y-1 hover:shadow-lg">
                <Wrench
                  size={34}
                  className="text-blue-700"
                  aria-hidden="true"
                />
                <h3 className="mt-5 font-bold text-slate-900">
                  Repair support
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Maintenance and repair coordination for assistive devices.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Terms and privacy */}
        <section id="legal" className="scroll-mt-24 bg-slate-50 px-6 py-16">
          <div className="mx-auto max-w-3xl text-center">
            <ShieldCheck
              size={34}
              className="mx-auto text-blue-700"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-2xl font-bold text-slate-900 sm:text-3xl">
              Your trust comes first
            </h2>
            <p className="mt-3 leading-7 text-slate-600">
              Read how AccessLoop works, what you agree to when you join, and how
              your personal and health information is protected.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/terms"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-800 transition hover:border-blue-300 hover:bg-blue-50"
              >
                <FileText size={18} aria-hidden="true" />
                Terms of Service
              </Link>
              <Link
                to="/privacy"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-800 transition hover:border-blue-300 hover:bg-blue-50"
              >
                <ShieldCheck size={18} aria-hidden="true" />
                Privacy Notice
              </Link>
            </div>
          </div>
        </section>

        {/* Call to action */}
        <section className="bg-blue-800 px-6 py-20 text-center">
          <div className="mx-auto max-w-3xl">
            <Stethoscope
              size={38}
              className="mx-auto text-blue-200"
              aria-hidden="true"
            />
            <h2 className="mt-6 text-3xl font-bold text-white sm:text-4xl">
              Better access. Greater independence.
            </h2>
            <p className="mt-5 leading-7 text-blue-100">
              Join a network working towards a world where access to assistive
              technology is not a barrier to participation.
            </p>
            <Link
              to="/register"
              className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 font-semibold text-blue-800 transition hover:bg-blue-50"
            >
              Join AccessLoop
              <ArrowRight size={19} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}

export default LandingPage;

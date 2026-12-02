import { HeartHandshake, Accessibility, ArrowRight, Menu } from "lucide-react";
import "./App.css";

function App() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <nav
          aria-label="Main navigation"
          className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5"
        >
          <a
            href="/"
            className="flex items-center gap-2"
            aria-label="AccessLoop home"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Accessibility size={24} aria-hidden="true" />
            </span>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              Access<span className="text-blue-700">Loop</span>
            </span>
          </a>

          <div className="hidden items-center gap-8 md:flex">
            <a
              href="#about"
              className="text-sm font-medium text-slate-600 hover:text-blue-700"
            >
              About
            </a>
            <a
              href="#how-it-works"
              className="text-sm font-medium text-slate-600 hover:text-blue-700"
            >
              How it works
            </a>
            <a
              href="#devices"
              className="text-sm font-medium text-slate-600 hover:text-blue-700"
            >
              Assistive devices
            </a>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            <button className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
              Log in
            </button>
            <button className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800">
              Get started
            </button>
          </div>

          <button
            type="button"
            className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 md:hidden"
            aria-label="Open navigation menu"
          >
            <Menu size={24} aria-hidden="true" />
          </button>
        </nav>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 md:grid-cols-2 md:py-28">
        <div>
          <span className="mb-6 inline-flex items-center gap-2 rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-800">
            <HeartHandshake size={17} aria-hidden="true" />
            Making assistive technology accessible
          </span>

          <h1 className="max-w-xl text-4xl font-bold leading-tight tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
            Access the support you need.
            <span className="text-blue-700"> Live with more independence.</span>
          </h1>

          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-600">
            AccessLoop connects people who need assistive devices with
            organisations that provide them, making access, borrowing and
            support easier.
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <button className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-3.5 font-semibold text-white transition hover:bg-blue-800">
              Explore devices
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <button className="rounded-lg border border-slate-300 bg-white px-6 py-3.5 font-semibold text-slate-700 transition hover:bg-slate-100">
              Learn more
            </button>
          </div>
        </div>

        <div
          className="flex min-h-80 items-center justify-center rounded-3xl bg-blue-100 p-10"
          aria-label="AccessLoop assistive technology illustration placeholder"
          role="img"
        >
          <div className="max-w-sm text-center">
            <Accessibility
              size={100}
              strokeWidth={1.3}
              className="mx-auto text-blue-700"
              aria-hidden="true"
            />
            <p className="mt-5 text-xl font-bold text-blue-950">
              More access. More possibilities.
            </p>
            <p className="mt-2 text-sm leading-6 text-blue-800">
              Connecting people, assistive devices and support networks.
            </p>
          </div>
        </div>
      </section>

      <section
        id="about"
        className="border-t border-slate-200 bg-white px-6 py-16"
      >
        <div className="mx-auto max-w-7xl text-center">
          <h2 className="text-2xl font-bold text-slate-950 sm:text-3xl">
            A more connected approach to assistive technology
          </h2>
          <p className="mx-auto mt-4 max-w-2xl leading-7 text-slate-600">
            We are building a network that helps beneficiaries find devices and
            connects institutions with the people they serve.
          </p>
        </div>
      </section>
    </main>
  );
}

export default App;

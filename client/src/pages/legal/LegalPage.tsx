import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import Footer from "../../components/Footer";
import Navbar from "../../components/Navbar";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

interface LegalPageProps {
  title: string;
  intro: string;
  version: string | undefined;
  sections: LegalSection[];
  otherLink: { to: string; label: string };
}

/** Shared layout for long-form legal documents with an in-page contents list. */
function LegalPage({ title, intro, version, sections, otherLink }: LegalPageProps) {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="mx-auto max-w-6xl px-6 py-14">
        <header className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
            AccessLoop
          </p>
          <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-4 text-lg leading-8 text-slate-600">{intro}</p>
          {version && (
            <p className="mt-3 text-sm text-slate-500">Version: {version}</p>
          )}
        </header>

        <div className="mt-12 grid gap-12 lg:grid-cols-[240px_1fr]">
          <nav aria-label="Contents" className="lg:sticky lg:top-24 lg:self-start">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              On this page
            </p>
            <ol className="space-y-2 text-sm">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="text-slate-600 hover:text-blue-700"
                  >
                    {index + 1}. {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <article className="max-w-3xl space-y-10">
            {sections.map((section, index) => (
              <section key={section.id} id={section.id} className="scroll-mt-24">
                <h2 className="text-xl font-bold text-slate-900">
                  {index + 1}. {section.title}
                </h2>
                <div className="mt-3 space-y-3 leading-7 text-slate-700">
                  {section.body}
                </div>
              </section>
            ))}

            <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 pt-8">
              <Link
                to={otherLink.to}
                className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                {otherLink.label}
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Create an account
              </Link>
            </div>
          </article>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default LegalPage;

import { useState } from "react";
import LoopMark from "./LoopMark";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";

function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-6"
      >
        <Link
          to="/"
          onClick={closeMenu}
          className="flex items-center gap-2"
          aria-label="AccessLoop home"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
            <LoopMark size={24} aria-hidden="true" />
          </span>

          <span className="text-xl font-bold tracking-tight text-slate-900">
            Access<span className="text-blue-700">Loop</span>
          </span>
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          <a
            href="/#about"
            className="text-sm font-medium text-slate-600 hover:text-blue-700"
          >
            About
          </a>
          <a
            href="/#how-it-works"
            className="text-sm font-medium text-slate-600 hover:text-blue-700"
          >
            How it works
          </a>
          <a
            href="/#devices"
            className="text-sm font-medium text-slate-600 hover:text-blue-700"
          >
            Assistive devices
          </a>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            to="/login"
            className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Log in
          </Link>

          <Link
            to="/register"
            className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
          >
            Get started
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="rounded-lg p-2 text-slate-700 transition hover:bg-slate-100 md:hidden"
          aria-label={
            isMenuOpen ? "Close navigation menu" : "Open navigation menu"
          }
          aria-expanded={isMenuOpen}
          aria-controls="mobile-navigation"
        >
          {isMenuOpen ? (
            <X size={24} aria-hidden="true" />
          ) : (
            <Menu size={24} aria-hidden="true" />
          )}
        </button>
      </nav>

      {isMenuOpen && (
        <div
          id="mobile-navigation"
          className="border-t border-slate-200 bg-white px-5 py-5 md:hidden"
        >
          <div className="flex flex-col gap-4">
            <a
              href="/#about"
              onClick={closeMenu}
              className="text-sm font-medium text-slate-700"
            >
              About
            </a>
            <a
              href="/#how-it-works"
              onClick={closeMenu}
              className="text-sm font-medium text-slate-700"
            >
              How it works
            </a>
            <a
              href="/#devices"
              onClick={closeMenu}
              className="text-sm font-medium text-slate-700"
            >
              Assistive devices
            </a>

            <div className="flex flex-col gap-3 border-t border-slate-200 pt-4">
              <Link
                to="/login"
                onClick={closeMenu}
                className="font-semibold text-slate-700"
              >
                Log in
              </Link>

              <Link
                to="/register"
                onClick={closeMenu}
                className="rounded-lg bg-blue-700 px-5 py-3 text-center font-semibold text-white hover:bg-blue-800"
              >
                Get started
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;

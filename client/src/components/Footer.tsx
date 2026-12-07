import { Heart } from "lucide-react";
import LoopMark from "./LoopMark";
import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <Link
          to="/"
          className="flex items-center gap-2"
          aria-label="AccessLoop home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
            <LoopMark size={21} aria-hidden="true" />
          </span>
          <span className="text-lg font-bold text-slate-900">
            Access<span className="text-blue-700">Loop</span>
          </span>
        </Link>

        <nav
          aria-label="Legal"
          className="flex items-center gap-5 text-sm font-medium text-slate-600"
        >
          <Link to="/terms" className="hover:text-blue-700">
            Terms of Service
          </Link>
          <Link to="/privacy" className="hover:text-blue-700">
            Privacy Notice
          </Link>
        </nav>

        <p className="flex items-center gap-1 text-sm text-slate-500">
          Built with{" "}
          <Heart
            size={14}
            className="fill-red-500 text-red-500"
            aria-hidden="true"
          />{" "}
          for a more inclusive world.
        </p>
      </div>

      <div className="border-t border-slate-100 px-6 py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} AccessLoop. All rights reserved.
      </div>
    </footer>
  );
}

export default Footer;

import { Link } from "react-router-dom";
import LoopMark from "../components/LoopMark";
import { useAuth } from "../context/AuthContext";
import { dashboardPathForUser } from "../lib/auth-routing";

/** Shown for any address that does not match a page. */
export default function NotFoundPage() {
  const { user, isAuthenticated } = useAuth();
  const home = isAuthenticated ? dashboardPathForUser(user) : "/";
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <span className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-700 text-white">
        <LoopMark size={30} />
      </span>
      <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
        Error 404
      </p>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">Page not found</h1>
      <p className="mt-3 max-w-md text-slate-600">
        The page you are looking for does not exist or has moved.
      </p>
      <Link
        to={home}
        className="mt-8 rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800"
      >
        {isAuthenticated ? "Go to my dashboard" : "Back to home"}
      </Link>
    </main>
  );
}

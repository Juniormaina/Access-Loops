import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { dashboardPathForUser } from "../lib/auth-routing";

/** Gate that requires an authenticated session, redirecting to /login. */
export default function ProtectedRoute({
  children,
  roles,
  platformRoles,
}: {
  children: ReactNode;
  roles?: readonly string[];
  platformRoles?: readonly string[];
}) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-700" />
          <p className="text-sm font-medium">Loading your session…</p>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (roles && roles.length > 0) {
    const activeRole =
      user?.memberships.find(
        (membership) => membership.organisationId === user?.activeOrganisationId,
      )?.role ?? user?.memberships[0]?.role ?? null;
    if (!activeRole || !roles.includes(activeRole)) {
      return <Navigate to={dashboardPathForUser(user)} replace />;
    }
  }

  if (platformRoles && platformRoles.length > 0) {
    if (!user?.platformRole || !platformRoles.includes(user.platformRole)) {
      return <Navigate to={dashboardPathForUser(user)} replace />;
    }
  }

  return <>{children}</>;
}

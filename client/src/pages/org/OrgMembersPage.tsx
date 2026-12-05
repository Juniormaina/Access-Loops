import {
  RotateCw,
  Search,
  UserPlus,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncState from "../../components/AsyncState";
import OrganisationLayout from "../../components/OrganisationLayout";
import { useAuth } from "../../context/AuthContext";
import {
  apiErrorMessage,
  inviteMember,
  listMembers,
  removeMember,
  updateMemberRole,
  type OrganisationMember,
} from "../../lib/api";

type MemberRole = "ORG_ADMIN" | "ORG_STAFF";

const roleLabels: Record<MemberRole, string> = {
  ORG_ADMIN: "Organisation admin",
  ORG_STAFF: "Organisation staff",
};

/** Organisation members: list, change roles, remove, and invite (ORG_ADMIN). */
export default function OrgMembersPage() {
  const { user } = useAuth();
  const orgId = user?.activeOrganisationId ?? null;
  const [members, setMembers] = useState<OrganisationMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberRole>("ORG_STAFF");
  const [inviteToken, setInviteToken] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return [];
    const page = await listMembers(orgId);
    return page;
  }, [orgId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    load()
      .then((page) => {
        if (!active) setMembers(page);
      })
      .catch((cause) => {
        if (active) setError(apiErrorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  const filtered = useMemo(() => {
    const term = q.toLowerCase();
    return members.filter(
      (member) =>
        member.email.toLowerCase().includes(term) ||
        member.fullName.toLowerCase().includes(term),
    );
  }, [members, q]);

  const handleUpdateRole = async (member: OrganisationMember, role: MemberRole) => {
    if (!orgId) return;
    setUpdatingId(member.userId);
    setError(null);
    try {
      const updated = await updateMemberRole(orgId, member.userId, role);
      setUpdatingId(null);
      setMembers((current) =>
        current.map((item) =>
          item.userId === updated.userId ? updated : item,
        ),
      );
    } catch (cause) {
      setUpdatingId(null);
      setError(apiErrorMessage(cause));
    }
  };

  const handleRemove = async (member: OrganisationMember) => {
    if (!orgId) return;
    if (!confirm(`Remove ${member.fullName} from the organisation?`)) return;
    setRemovingId(member.userId);
    setError(null);
    try {
      await removeMember(orgId, member.userId);
      setRemovingId(null);
      setMembers((current) =>
        current.filter((item) => item.userId !== member.userId),
      );
    } catch (cause) {
      setRemovingId(null);
      setError(apiErrorMessage(cause));
    }
  };

  const handleInvite = async () => {
    if (!orgId) return;
    setInviting(true);
    setError(null);
    try {
      const created = await inviteMember(orgId, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setInviting(false);
      setInviteEmail("");
      setInviteToken(created.token);
    } catch (cause) {
      setInviting(false);
      setError(apiErrorMessage(cause));
    }
  };

  if (loading) {
    return (
      <OrganisationLayout>
        <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Members
          </h1>
          <p className="mt-3 text-sm text-slate-500">Loading…</p>
        </div>
      </OrganisationLayout>
    );
  }

  return (
    <OrganisationLayout>
      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Members
            </h1>
            <p className="mt-3 text-sm text-slate-500">
              Manage organisation membership and roles.
            </p>
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => load().then((page) => setMembers(page))}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RotateCw size={16} /> Refresh
            </button>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Search size={16} />
            <span className="sr-only">Search members</span>
            <input
              id="members-search"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Search by name or email"
              className="ml-3 flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </label>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-white">
          <AsyncState
            loading={loading}
            error={null}
            empty={!loading && filtered.length === 0}
            emptyTitle="No members"
            emptyMessage="No organisation members found."
          >
            <>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Member
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Role
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Status
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((member) => {
                    const updating = updatingId === member.userId;
                    const role = member.role as MemberRole;
                    return (
                      <tr key={member.id} className="hover:bg-slate-50 transition">
                        <td className="px-5 py-4">
                          <div>
                            <p className="font-semibold text-slate-900">
                              {member.fullName}
                            </p>
                            <p className="text-xs text-slate-500">
                              {member.email}
                            </p>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          {updating ? (
                            <select
                              value={role}
                              onChange={(event) =>
                                handleUpdateRole(
                                  member,
                                  event.target.value as MemberRole,
                                )
                              }
                              disabled={updating}
                              className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                            >
                              {Object.entries(roleLabels).map(([key, label]) => (
                                <option key={key} value={key}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                role === "ORG_ADMIN"
                                  ? "bg-blue-50 text-blue-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {roleLabels[role]}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleUpdateRole(member, role)}
                            disabled={updating}
                            className={`ml-2 text-xs font-semibold transition ${
                              role === "ORG_ADMIN"
                                ? "text-blue-700 hover:bg-blue-50"
                                : "text-blue-700 hover:bg-blue-50"
                            } rounded-xl px-3 py-1.5 border border-transparent`}
                          >
                            {updating ? "Saving…" : "Change role"}
                          </button>
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {member.status}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemove(member)}
                            disabled={removingId === member.userId}
                            className="rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                          >
                            {removingId === member.userId
                              ? "Removing…"
                              : "Remove"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          </AsyncState>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-xl font-semibold text-slate-900">
            Invite member
          </h2>
          <p className="mb-4 text-sm text-slate-500">
            Send a one-time invitation. The invitee accepts with the token
            using their own account.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleInvite();
            }}
            className="grid gap-4 sm:grid-cols-4 items-end"
          >
            <div className="col-span-4 sm:col-span-2">
              <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Email address
              </label>
              <input
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                type="email"
                required
                className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />
            </div>
            <div className="col-span-4 sm:col-span-2">
              <label className="block mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Role
              </label>
              <select
                value={inviteRole}
                onChange={(event) =>
                  setInviteRole(event.target.value as MemberRole)
                }
                className="block w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              >
                {Object.entries(roleLabels).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
            <div className="col-span-4">
              <button
                type="submit"
                disabled={inviting}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <UserPlus size={16} /> {inviting ? "Inviting…" : "Send invitation"}
              </button>
            </div>
            {inviteToken && (
              <div className="col-span-4 mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                <p className="font-semibold">Invitation token</p>
                <p className="mt-1 font-mono text-xs break-all">{inviteToken}</p>
                <p className="mt-2 text-xs text-amber-600">
                  Share this token with the invitee so they can accept the
                  invitation.
                </p>
              </div>
            )}
          </form>
        </div>
      </div>
    </OrganisationLayout>
  );
}

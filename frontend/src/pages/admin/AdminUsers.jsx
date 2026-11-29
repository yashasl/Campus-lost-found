import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import PageError from "../../components/PageError";
import EmptyState from "../../components/EmptyState";
import Pagination from "../../components/Pagination";
import ConfirmDialog from "../../components/ConfirmDialog";
import Avatar from "../../components/Avatar";
import { RoleBadge } from "../../components/StatusBadge";
import { Spinner } from "../../components/Spinner";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { adminApi } from "../../api/admin";
import { getErrorMessage } from "../../api/client";
import { formatDate } from "../../lib/format";
import { useDebounce } from "../../hooks/useDebounce";

export default function AdminUsers() {
  const { user } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [target, setTarget] = useState(null);
  const [updating, setUpdating] = useState(false);
  const debouncedQ = useDebounce(q, 350);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError(null);
    adminApi
      .users({
        q: debouncedQ.trim() || undefined,
        role: role || undefined,
        is_active: activeFilter === "" ? undefined : activeFilter === "true",
        page,
        page_size: 15,
      })
      .then(({ data: payload }) => {
        if (!ignore) setData(payload);
      })
      .catch((requestError) => {
        if (!ignore) setError(requestError);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [activeFilter, debouncedQ, page, refreshKey, role]);

  const handleToggle = async () => {
    if (!target) return;
    setUpdating(true);
    try {
      await adminApi.updateUser(target.id, { is_active: !target.is_active });
      toast.success(
        target.is_active ? "User deactivated" : "User reactivated",
        `${target.full_name} has been ${target.is_active ? "deactivated" : "reactivated"}.`
      );
      setTarget(null);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      toast.error("Unable to update user", getErrorMessage(requestError));
    } finally {
      setUpdating(false);
    }
  };

  const users = data?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="User management"
        description="View registered students, faculty and administrators. Deactivated accounts cannot sign in or submit reports."
        actions={
          <Link to="/admin/claims" className="btn btn-secondary">
            <ShieldCheck className="h-4 w-4" />
            Review claims
          </Link>
        }
      />

      <section className="card p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
              placeholder="Search by name or email…"
              className="input pl-10"
              aria-label="Search users"
            />
          </div>
          <select
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setPage(1);
            }}
            className="input lg:w-44"
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            <option value="student">Students</option>
            <option value="faculty">Faculty</option>
            <option value="admin">Administrators</option>
          </select>
          <select
            value={activeFilter}
            onChange={(event) => {
              setActiveFilter(event.target.value);
              setPage(1);
            }}
            className="input lg:w-44"
            aria-label="Filter by account status"
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Deactivated</option>
          </select>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">
          {loading ? "Loading users…" : `${data?.total ?? 0} ${data?.total === 1 ? "user" : "users"}`}
        </p>
      </div>

      {loading ? (
        <div className="card p-6">
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="skeleton h-12 w-full" />
            ))}
          </div>
        </div>
      ) : error ? (
        <PageError title="We couldn't load users" message={getErrorMessage(error)} onRetry={() => setRefreshKey((value) => value + 1)} />
      ) : users.length ? (
        <>
          <div className="table-wrap">
            <table className="table-base">
              <thead>
                <tr>
                  <th className="table-th">User</th>
                  <th className="table-th">Department</th>
                  <th className="table-th">Role</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Joined</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((member) => {
                  const isSelf = member.id === user?.id;
                  return (
                    <tr key={member.id} className="hover:bg-slate-50/60">
                      <td className="table-td">
                        <div className="flex items-center gap-3">
                          <Avatar name={member.full_name} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink-950">
                              {member.full_name} {isSelf ? <span className="text-xs font-normal text-slate-400">(you)</span> : null}
                            </p>
                            <p className="truncate text-xs text-slate-500">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="table-td">{member.department || "—"}</td>
                      <td className="table-td"><RoleBadge role={member.role} /></td>
                      <td className="table-td">
                        <span className={`badge ${member.is_active ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20" : "bg-slate-100 text-slate-500 ring-slate-500/20"}`}>
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {member.is_active ? "Active" : "Deactivated"}
                        </span>
                      </td>
                      <td className="table-td text-slate-500">{formatDate(member.created_at)}</td>
                      <td className="table-td text-right">
                        <button
                          type="button"
                          onClick={() => setTarget(member)}
                          disabled={isSelf}
                          className={`btn btn-sm ${
                            member.is_active
                              ? "btn-secondary text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                              : "btn-secondary text-emerald-600 hover:border-emerald-200 hover:bg-emerald-50"
                          }`}
                          title={isSelf ? "You cannot change your own account status" : undefined}
                        >
                          {member.is_active ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                          {member.is_active ? "Deactivate" : "Reactivate"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      ) : (
        <EmptyState
          icon={Users}
          title="No users match your filters"
          description="Try a different search term or clear the filters."
          action={
            <button
              type="button"
              onClick={() => {
                setQ("");
                setRole("");
                setActiveFilter("");
                setPage(1);
              }}
              className="btn btn-secondary"
            >
              Clear filters
            </button>
          }
        />
      )}

      <ConfirmDialog
        open={Boolean(target)}
        title={target?.is_active ? "Deactivate this account?" : "Reactivate this account?"}
        description={
          target?.is_active
            ? `${target?.full_name} will be signed out and will no longer be able to sign in or submit reports. Their existing reports remain in the system.`
            : `${target?.full_name} will be able to sign in and use the platform again.`
        }
        confirmLabel={target?.is_active ? "Deactivate account" : "Reactivate account"}
        tone={target?.is_active ? "danger" : "primary"}
        loading={updating}
        onConfirm={handleToggle}
        onClose={() => setTarget(null)}
      >
        {updating ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Spinner className="h-4 w-4" /> Updating account…
          </div>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}

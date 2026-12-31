"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  MailPlus,
  Search,
  ShieldCheck,
  UserCheck,
  UserRound,
  UserX,
  Users,
} from "lucide-react";
import {
  inviteAccount,
  permanentlyRemoveAccount,
  updateProfileAccess,
  type DashboardActionState,
} from "@/app/dashboard/dashboard-actions";
import type { Profile } from "@/lib/supabase/database.types";

const initialState: DashboardActionState = {};

function ActionMessage({ state }: { state: DashboardActionState }) {
  if (!state.error && !state.success) return null;

  return (
    <p
      aria-live="polite"
      className={`mt-3 text-sm ${state.error ? "text-red-700" : "text-emerald-700"}`}
      role={state.error ? "alert" : "status"}
    >
      {state.error ?? state.success}
    </p>
  );
}

function useRefreshOnSuccess(success: string | undefined) {
  const router = useRouter();

  useEffect(() => {
    if (success) router.refresh();
  }, [router, success]);
}

function InviteAccountForm({ serviceRoleConfigured }: { serviceRoleConfigured: boolean }) {
  const [state, formAction, pending] = useActionState(inviteAccount, initialState);
  useRefreshOnSuccess(state.success);

  return (
    <form action={formAction} className="grid gap-4 md:grid-cols-[1fr_1.15fr_0.75fr_auto] md:items-end">
      <label className="grid gap-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
        <span>Full name</span>
        <input
          autoComplete="name"
          className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium normal-case tracking-normal text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100"
          maxLength={100}
          name="full_name"
          placeholder="Alex Morgan"
          required
        />
      </label>
      <label className="grid gap-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
        <span>Email address</span>
        <input
          autoComplete="email"
          className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium normal-case tracking-normal text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100"
          name="email"
          placeholder="alex@example.com"
          required
          type="email"
        />
      </label>
      <label className="grid gap-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
        <span>Account type</span>
        <select
          className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold normal-case tracking-normal text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100"
          defaultValue="user"
          name="role"
        >
          <option value="user">User</option>
          <option value="worker">Worker</option>
          <option value="admin">Admin</option>
        </select>
      </label>
      <div>
        <button
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:-translate-y-0.5 hover:bg-indigo-700 disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-60 md:w-auto"
          disabled={pending || !serviceRoleConfigured}
          type="submit"
        >
          <MailPlus className="h-4 w-4" />
          {pending ? "Sending invitation..." : "Invite account"}
        </button>
      </div>
      <p className="text-xs leading-relaxed text-slate-500 md:col-span-4">
        The invited person will receive an email link to set up their sign-in.
      </p>
      <div className="md:col-span-4">
        <ActionMessage state={state} />
      </div>
    </form>
  );
}

function AccessForm({
  profile,
  isCurrentUser,
}: {
  profile: Profile;
  isCurrentUser: boolean;
}) {
  const [state, formAction, pending] = useActionState(updateProfileAccess, initialState);
  useRefreshOnSuccess(state.success);

  if (isCurrentUser) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2.5 text-sm font-semibold text-indigo-700">
        <ShieldCheck className="h-4 w-4" />
        Your active Admin access is protected
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2.5">
      <input name="profile_id" type="hidden" value={profile.id} />
      <label className="grid gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
        <span>Account type</span>
        <select
          className="h-10 min-w-32 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold normal-case tracking-normal text-slate-700 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
          defaultValue={profile.role}
          name="role"
        >
          <option value="user">User</option>
          <option value="worker">Worker</option>
          <option value="admin">Admin</option>
        </select>
      </label>
      <label className="grid gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
        <span>Status</span>
        <select
          className="h-10 min-w-28 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold normal-case tracking-normal text-slate-700 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
          defaultValue={String(profile.is_active)}
          name="is_active"
        >
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      </label>
      <button
        className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Saving..." : "Save"}
      </button>
      <ActionMessage state={state} />
    </form>
  );
}

function RemoveAccountForm({
  profile,
  isCurrentUser,
  serviceRoleConfigured,
}: {
  profile: Profile;
  isCurrentUser: boolean;
  serviceRoleConfigured: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    permanentlyRemoveAccount,
    initialState,
  );
  useRefreshOnSuccess(state.success);

  if (isCurrentUser) return null;

  return (
    <details className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 [&[open]]:border-red-200 [&[open]]:bg-red-50/70">
      <summary className="cursor-pointer text-sm font-bold text-slate-600 marker:text-slate-400">
        Permanently remove account
      </summary>
      <p className="mt-2 text-sm leading-relaxed text-red-800">
        This permanently deletes the sign-in account and cannot be undone.
        Accounts with complaint or work-report history cannot be deleted; deactivate
        those accounts instead so records are preserved.
      </p>
      <form
        action={formAction}
        className="mt-3 flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          if (
            !window.confirm(
              `Permanently remove ${profile.email}? This action cannot be undone.`,
            )
          ) {
            event.preventDefault();
          }
        }}
      >
        <input name="profile_id" type="hidden" value={profile.id} />
        <label className="grid gap-1 text-xs font-medium text-red-900">
          Type {profile.email} to confirm
          <input
            autoComplete="off"
            className="min-w-64 rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-normal"
            name="confirmation_email"
            required
            type="email"
          />
        </label>
        <button
          className="rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={pending || !serviceRoleConfigured}
          type="submit"
        >
          {pending ? "Removing..." : "Permanently remove"}
        </button>
      </form>
      {!serviceRoleConfigured ? (
        <p className="mt-2 text-xs text-red-700">
          Configure the server-only Supabase service-role key to enable permanent removal.
        </p>
      ) : null}
      <ActionMessage state={state} />
    </details>
  );
}

export function AccountManagement({
  profiles,
  currentUserId,
  serviceRoleConfigured,
}: {
  profiles: Profile[];
  currentUserId: string;
  serviceRoleConfigured: boolean;
}) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredProfiles = useMemo(() => {
    const query = search.trim().toLowerCase();
    return profiles.filter((profile) => {
      if (roleFilter !== "all" && profile.role !== roleFilter) return false;
      if (statusFilter === "active" && !profile.is_active) return false;
      if (statusFilter === "inactive" && profile.is_active) return false;
      if (!query) return true;
      return [profile.full_name, profile.email, profile.role]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(query));
    });
  }, [profiles, roleFilter, search, statusFilter]);

  const activeCount = profiles.filter((profile) => profile.is_active).length;
  const inactiveCount = profiles.length - activeCount;
  const adminCount = profiles.filter((profile) => profile.role === "admin").length;

  const stats = [
    {
      label: "Total accounts",
      value: profiles.length,
      icon: Users,
      iconClass: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Active users",
      value: activeCount,
      icon: UserCheck,
      iconClass: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Administrators",
      value: adminCount,
      icon: ShieldCheck,
      iconClass: "bg-violet-50 text-violet-600",
    },
    {
      label: "Inactive",
      value: inactiveCount,
      icon: UserX,
      iconClass: "bg-slate-100 text-slate-500",
    },
  ];

  return (
    <main className="dashboard-surface min-h-screen px-4 py-6 text-slate-900 sm:px-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="relative overflow-hidden rounded-[1.5rem] border border-slate-800/10 bg-slate-950 px-6 py-7 text-white shadow-xl shadow-slate-900/10 sm:px-8">
          <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Link
                className="mb-5 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-slate-300 transition hover:text-white"
                href="/dashboard"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to dashboard
              </Link>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-300">
                Administration
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                Account management
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
                Invite team members, manage access levels, and maintain account status.
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-sm">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  System status
                </p>
                <p className="mt-0.5 text-sm font-bold text-white">{activeCount} active accounts</p>
              </div>
            </div>
          </div>
        </header>

        {!serviceRoleConfigured ? (
          <aside
            className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950"
            role="status"
          >
            Inviting and permanently removing accounts require the server-only{" "}
            <code className="font-semibold">SUPABASE_SERVICE_ROLE_KEY</code>. Add it
            to the server environment and restart the app. Never use a
            <code className="mx-1 font-semibold">NEXT_PUBLIC_</code> prefix for this
            key.
          </aside>
        ) : null}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/5 sm:p-5"
                key={stat.label}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                      {stat.label}
                    </p>
                    <p className="mt-2 text-2xl font-bold text-slate-950">{stat.value}</p>
                  </div>
                  <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${stat.iconClass}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <section className="rounded-[1.25rem] border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
              <MailPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-950">Invite an account</h2>
              <p className="mt-1 text-sm text-slate-500">
                Send an invitation and choose the account&apos;s starting access level.
              </p>
            </div>
          </div>
          <InviteAccountForm serviceRoleConfigured={serviceRoleConfigured} />
        </section>

        <section className="overflow-hidden rounded-[1.25rem] border border-slate-200/80 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-950">
                Accounts <span className="ml-1 text-slate-400">({profiles.length})</span>
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Search and manage access across all registered profiles.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100 sm:w-56"
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search accounts..."
                  type="search"
                  value={search}
                />
              </label>
              <select
                aria-label="Filter by account type"
                className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                onChange={(event) => setRoleFilter(event.target.value)}
                value={roleFilter}
              >
                <option value="all">All roles</option>
                <option value="user">User</option>
                <option value="worker">Worker</option>
                <option value="admin">Admin</option>
              </select>
              <select
                aria-label="Filter by account status"
                className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                onChange={(event) => setStatusFilter(event.target.value)}
                value={statusFilter}
              >
                <option value="all">All status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          {filteredProfiles.length ? (
            <div className="divide-y divide-slate-100">
              {filteredProfiles.map((profile) => {
                const isCurrentUser = profile.id === currentUserId;
                const initials = (profile.full_name || profile.email)
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part.charAt(0).toUpperCase())
                  .join("");
                const roleStyle =
                  profile.role === "admin"
                    ? "bg-violet-50 text-violet-700 ring-violet-100"
                    : profile.role === "worker"
                      ? "bg-sky-50 text-sky-700 ring-sky-100"
                      : "bg-emerald-50 text-emerald-700 ring-emerald-100";
                return (
                  <article className="px-5 py-5 transition hover:bg-slate-50/60 sm:px-6" key={profile.id}>
                    <div className="grid gap-5 xl:grid-cols-[minmax(260px,1.2fr)_minmax(360px,1fr)] xl:items-start">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-slate-800 to-indigo-700 text-sm font-bold text-white shadow-sm">
                          {initials || <UserRound className="h-5 w-5" />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate font-bold text-slate-950">
                              {profile.full_name || "Unnamed account"}
                            </h3>
                            {isCurrentUser ? (
                              <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                                You
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 break-all text-sm text-slate-500">{profile.email}</p>
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ring-1 ring-inset ${roleStyle}`}>
                              {profile.role}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                                profile.is_active
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  profile.is_active ? "bg-emerald-500" : "bg-slate-400"
                                }`}
                              />
                              {profile.is_active ? "Active" : "Inactive"}
                            </span>
                            {profile.requested_role ? (
                              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
                                Requested: {profile.requested_role}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                      <div>
                        <AccessForm
                          isCurrentUser={isCurrentUser}
                          key={`${profile.id}:${profile.role}:${profile.is_active}`}
                          profile={profile}
                        />
                        <RemoveAccountForm
                          isCurrentUser={isCurrentUser}
                          profile={profile}
                          serviceRoleConfigured={serviceRoleConfigured}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-400">
                <Search className="h-5 w-5" />
              </div>
              <p className="mt-3 font-bold text-slate-700">No accounts found</p>
              <p className="mt-1 text-sm text-slate-500">Try changing the search or filters.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ComplaintDashboard } from "@/app/dashboard/complaint-dashboard";
import {
  assignComplaint,
  createWorkerReport,
  updateAssignedComplaint,
  updateProfileAccess,
  updateComplaintStatus,
  type DashboardActionState,
} from "@/app/dashboard/dashboard-actions";
import { SignOutButton } from "@/app/dashboard/sign-out-button";
import type {
  Complaint,
  ComplaintStatus,
  Profile,
  ProfileRole,
  RequestedProfileRole,
  WorkerReport,
} from "@/lib/supabase/database.types";

type RoleDashboardProps = {
  role: ProfileRole;
  currentUserId: string;
  complaints: Complaint[];
  reports: WorkerReport[];
  profiles: Profile[];
  fullName: string;
  email: string;
  requestedRole: RequestedProfileRole | null;
  isActive: boolean;
};

const initialActionState: DashboardActionState = {};
const complaintStatuses: ComplaintStatus[] = [
  "pending",
  "in_progress",
  "blocked",
  "resolved",
  "closed",
];

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(date);
}

function formatStatus(status: ComplaintStatus) {
  return status.replace(/_/g, " ");
}

function DashboardHeader({
  role,
  fullName,
  email,
}: {
  role: ProfileRole;
  fullName: string;
  email: string;
}) {
  const title =
    role === "admin"
      ? "Administration"
      : role === "worker"
        ? "Worker workspace"
        : "My complaints";
  const description =
    role === "admin"
      ? "Manage complaints, assignments, and account access."
      : role === "worker"
        ? "Complete assigned complaints or add a reason they cannot be completed."
        : "Submit, track, and review your complaints in one place.";

  return (
    <header className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-blue-700">
          BFC-NOOBS · {role}
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-950">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
        <p className="mt-2 text-sm text-slate-500">
          Signed in as {fullName || email} · {email}
        </p>
      </div>
    </header>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-bold text-slate-950">{value}</p>
    </div>
  );
}

function ActionMessage({ state }: { state: DashboardActionState }) {
  if (!state.error && !state.success) return null;

  return (
    <p
      aria-live="polite"
      className={`mt-2 text-sm ${state.error ? "text-red-700" : "text-emerald-700"}`}
      role={state.error ? "alert" : "status"}
    >
      {state.error ?? state.success}
    </p>
  );
}

function ComplaintStatusForm({ complaint }: { complaint: Complaint }) {
  const [state, formAction, pending] = useActionState(
    updateComplaintStatus,
    initialActionState,
  );

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input name="complaint_id" type="hidden" value={complaint.id} />
      <label className="sr-only" htmlFor={`status-${complaint.id}`}>
        New status for ticket {complaint.ticket_number}
      </label>
      <select
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize"
        defaultValue={complaint.status}
        id={`status-${complaint.id}`}
        name="status"
      >
        {complaintStatuses.map((status) => (
          <option className="capitalize" key={status} value={status}>
            {formatStatus(status)}
          </option>
        ))}
      </select>
      <button
        className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Saving..." : "Update"}
      </button>
      <ActionMessage state={state} />
    </form>
  );
}

function AssignmentForm({
  complaint,
  workers,
}: {
  complaint: Complaint;
  workers: Profile[];
}) {
  const [state, formAction, pending] = useActionState(
    assignComplaint,
    initialActionState,
  );

  if (workers.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        Create an active Worker profile before assigning complaints.
      </p>
    );
  }

  return (
    <form action={formAction} className="mt-3 flex flex-wrap items-center gap-2">
      <input name="complaint_id" type="hidden" value={complaint.id} />
      <label className="sr-only" htmlFor={`worker-${complaint.id}`}>
        Assign ticket {complaint.ticket_number} to a worker
      </label>
      <select
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        defaultValue={
          workers.some((worker) => worker.id === complaint.worker_id)
            ? complaint.worker_id ?? ""
            : ""
        }
        id={`worker-${complaint.id}`}
        name="worker_id"
        required
      >
        <option disabled value="">
          Select worker
        </option>
        {workers.map((worker) => (
          <option key={worker.id} value={worker.id}>
            {worker.full_name || worker.email}
          </option>
        ))}
      </select>
      <button
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Assigning..." : "Assign"}
      </button>
      <ActionMessage state={state} />
    </form>
  );
}

function AccountAccessForm({
  profile,
  isCurrentUser,
}: {
  profile: Profile;
  isCurrentUser: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    updateProfileAccess,
    initialActionState,
  );
  const router = useRouter();
  const handledSuccess = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (state.success && handledSuccess.current !== state.success) {
      handledSuccess.current = state.success;
      router.refresh();
    }

    if (!state.success) {
      handledSuccess.current = undefined;
    }
  }, [router, state.success]);

  if (isCurrentUser) {
    return (
      <p className="text-sm text-slate-500">
        Your own active Admin access is protected.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input name="profile_id" type="hidden" value={profile.id} />
      <label className="sr-only" htmlFor={`role-${profile.id}`}>
        Role for {profile.full_name || profile.email}
      </label>
      <select
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize"
        defaultValue={profile.role}
        id={`role-${profile.id}`}
        name="role"
      >
        <option value="user">User</option>
        <option value="worker">Worker</option>
        <option value="admin">Admin</option>
      </select>
      <label className="sr-only" htmlFor={`active-${profile.id}`}>
        Account status for {profile.full_name || profile.email}
      </label>
      <select
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        defaultValue={String(profile.is_active)}
        id={`active-${profile.id}`}
        name="is_active"
      >
        <option value="true">Active</option>
        <option value="false">Inactive</option>
      </select>
      <button
        className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Saving..." : "Save access"}
      </button>
      <ActionMessage state={state} />
    </form>
  );
}

function WorkerComplaintUpdateForm({ complaint }: { complaint: Complaint }) {
  const [state, formAction, pending] = useActionState(
    updateAssignedComplaint,
    initialActionState,
  );
  const router = useRouter();
  const handledSuccess = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (state.success && handledSuccess.current !== state.success) {
      handledSuccess.current = state.success;
      router.refresh();
    }

    if (!state.success) {
      handledSuccess.current = undefined;
    }
  }, [router, state.success]);

  return (
    <form
      action={formAction}
      className="grid gap-4"
      key={`${complaint.id}:${complaint.status}:${complaint.resolution_notes ?? ""}`}
    >
      <input name="complaint_id" type="hidden" value={complaint.id} />
      <label className="grid gap-1 text-sm font-medium text-slate-700">
        Status
        <select
          className="rounded-lg border border-slate-300 px-3 py-2"
          defaultValue={complaint.status === "resolved" ? "resolved" : "in_progress"}
          name="status"
        >
          <option value="in_progress">In progress</option>
          <option value="resolved">Done</option>
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium text-slate-700">
        Work note (optional)
        <textarea
          className="rounded-lg border border-slate-300 px-3 py-2"
          defaultValue={complaint.resolution_notes ?? ""}
          maxLength={2000}
          name="work_note"
          placeholder="Describe work completed, progress, or blockers"
          rows={4}
        />
      </label>
      <div>
        <button
          className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
          disabled={pending}
          type="submit"
        >
          {pending ? "Saving..." : "Update complaint"}
        </button>
        <ActionMessage state={state} />
      </div>
    </form>
  );
}

function WorkerReportForm({ complaints }: { complaints: Complaint[] }) {
  const [state, formAction, pending] = useActionState(
    createWorkerReport,
    initialActionState,
  );
  const router = useRouter();
  const handledSuccess = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (state.success && handledSuccess.current !== state.success) {
      handledSuccess.current = state.success;
      router.refresh();
    }

    if (!state.success) {
      handledSuccess.current = undefined;
    }
  }, [router, state.success]);

  return (
    <form action={formAction} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          Report type
          <input
            className="rounded-lg border border-slate-300 px-3 py-2"
            maxLength={80}
            name="issue_type"
            placeholder="e.g. Progress update, Delay, Materials needed"
            required
            type="text"
          />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          Related complaint (optional)
          <select
            className="rounded-lg border border-slate-300 px-3 py-2"
            defaultValue=""
            name="complaint_id"
          >
            <option value="">General work report</option>
            {complaints.map((complaint) => (
              <option key={complaint.id} value={complaint.id}>
                Ticket #{complaint.ticket_number} · {complaint.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="grid gap-1 text-sm font-medium text-slate-700">
        Work report
        <textarea
          className="rounded-lg border border-slate-300 px-3 py-2"
          maxLength={2000}
          name="description"
          placeholder="Describe the work performed, progress, or issues encountered"
          required
          rows={5}
        />
      </label>
      <div>
        <button
          className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
          disabled={pending}
          type="submit"
        >
          {pending ? "Submitting..." : "Submit work report"}
        </button>
        <ActionMessage state={state} />
      </div>
    </form>
  );
}

function WorkerDashboard({
  complaints,
  fullName,
  email,
  isActive,
  reports,
}: RoleDashboardProps) {
  const [activeSection, setActiveSection] = useState<
    "overview" | "complaints" | "report-work" | "my-reports" | "account" | "guide"
  >("overview");

  const inProgressCount = complaints.filter(
    (complaint) => complaint.status === "in_progress",
  ).length;
  const pendingCount = complaints.filter(
    (complaint) => complaint.status === "pending",
  ).length;
  const resolvedCount = complaints.filter(
    (complaint) => complaint.status === "resolved",
  ).length;

  const sections: { id: typeof activeSection; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "complaints", label: "Assigned complaints" },
    { id: "report-work", label: "Report work" },
    { id: "my-reports", label: "My reports" },
    { id: "account", label: "Account" },
    { id: "guide", label: "Guide" },
  ];

  return (
    <main className="staff-dashboard min-h-screen bg-slate-100 px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <DashboardHeader role="worker" fullName={fullName} email={email} />

        <nav
          aria-label="Worker dashboard sections"
          className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
        >
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => setActiveSection(section.id)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                activeSection === section.id
                  ? "bg-blue-700 text-white"
                  : "border border-slate-300 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {section.label}
            </button>
          ))}
        </nav>

        {activeSection === "overview" ? (
          <section aria-label="Worker overview" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard label="Assigned complaints" value={complaints.length} />
            <SummaryCard label="Pending / assigned" value={pendingCount} />
            <SummaryCard label="In progress" value={inProgressCount} />
            <SummaryCard label="Resolved" value={resolvedCount} />
          </section>
        ) : null}

        {activeSection === "complaints" ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-5">
              <h2 className="text-xl font-semibold text-slate-950">Assigned complaints</h2>
              <p className="mt-1 text-sm text-slate-500">
                Mark assigned complaints as in progress or done, and add work notes as needed.
              </p>
            </div>
            {complaints.length ? (
              <div className="divide-y divide-slate-100">
                {complaints.map((complaint) => (
                  <article className="grid gap-4 px-6 py-5 lg:grid-cols-[1fr_minmax(18rem,24rem)]" key={complaint.id}>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                        Ticket #{complaint.ticket_number} · {complaint.category}
                      </p>
                      <h3 className="mt-1 text-lg font-semibold text-slate-900">{complaint.title}</h3>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                        {complaint.description}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">
                        Priority: {complaint.priority} · {formatDate(complaint.created_at)}
                      </p>
                      {complaint.resolution_notes ? (
                        <p className="mt-3 text-sm text-slate-600">
                          Work note: {complaint.resolution_notes}
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <p className="mb-2 text-sm font-semibold capitalize text-slate-700">
                        Status: {formatStatus(complaint.status)}
                      </p>
                      {complaint.status === "pending" || complaint.status === "in_progress" ? (
                        <WorkerComplaintUpdateForm complaint={complaint} />
                      ) : (
                        <p className="text-sm text-slate-500">
                          This complaint is {formatStatus(complaint.status).toLowerCase()} and can no longer be updated here.
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="px-6 py-10 text-sm text-slate-500">
                No complaints are currently assigned to you.
              </p>
            )}
          </section>
        ) : null}

        {activeSection === "report-work" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5">
              <h2 className="text-xl font-semibold text-slate-950">Report about work</h2>
              <p className="mt-1 text-sm text-slate-500">
                Submit progress updates or work reports for administrators to review.
              </p>
            </div>
            <WorkerReportForm complaints={complaints} />
          </section>
        ) : null}

        {activeSection === "my-reports" ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-5">
              <h2 className="text-xl font-semibold text-slate-950">My work reports</h2>
            </div>
            {reports.length ? (
              <div className="divide-y divide-slate-100">
                {reports.map((report) => (
                  <article className="px-6 py-4" key={report.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-slate-900">{report.issue_type}</h3>
                      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        {report.status}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                      {report.description}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      {report.complaint_id ? `Related complaint: ${report.complaint_id} · ` : "General report · "}
                      {formatDate(report.created_at)}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="px-6 py-8 text-sm text-slate-500">No work reports submitted yet.</p>
            )}
          </section>
        ) : null}

        {activeSection === "account" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-950">Account</h2>
            <p className="mt-1 text-sm text-slate-500">
              Your account details, access status, and responsibilities as a worker.
            </p>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="font-medium text-slate-500">Name</dt>
                <dd className="mt-1 text-slate-900">{fullName || "—"}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Email</dt>
                <dd className="mt-1 text-slate-900">{email}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Role</dt>
                <dd className="mt-1 capitalize text-slate-900">worker</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Account status</dt>
                <dd className="mt-1 text-slate-900">{isActive ? "Active" : "Inactive"}</dd>
              </div>
            </dl>
            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">Responsibilities and authorities</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>View and act only on complaints assigned to your account.</li>
                <li>Update assigned complaint progress by marking work as in progress or done and adding clear work notes.</li>
                <li>Submit work reports about progress, blockers, or completed actions for administrator review.</li>
                <li>Use accurate, professional information; do not access or change records outside your assigned authority.</li>
              </ul>
            </div>
            <div className="mt-6 border-t border-slate-200 pt-4">
              <SignOutButton />
            </div>
          </section>
        ) : null}

        {activeSection === "guide" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Help center</p>
            <h2 className="mt-1 text-xl font-semibold text-slate-950">Worker guide</h2>
            <p className="mt-1 text-sm text-slate-500">
              Guidance for handling assigned complaints, reporting work, and following portal rules.
            </p>
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              <article className="rounded-xl bg-slate-50 p-4">
                <h3 className="font-semibold text-slate-900">Handling assigned complaints</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  <li>Review complaint details, priority, and any notes before taking action.</li>
                  <li>Mark a complaint <strong>In progress</strong> when you are actively working on it.</li>
                  <li>Mark it <strong>Done</strong> when the issue has been resolved, and include a clear work note when helpful.</li>
                  <li>Only complaints assigned to you and in a worker-updatable state can be changed here.</li>
                </ul>
              </article>
              <article className="rounded-xl bg-slate-50 p-4">
                <h3 className="font-semibold text-slate-900">Reporting about work</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  <li>Submit work reports to document progress, delays, materials needed, or completed actions.</li>
                  <li>Link a report to a related assigned complaint when applicable, or submit a general report.</li>
                  <li>Provide factual, specific descriptions so administrators can review and support resolution.</li>
                </ul>
              </article>
              <article className="rounded-xl bg-slate-50 p-4">
                <h3 className="font-semibold text-slate-900">Account, access, and conduct</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  <li>Check your account status in the Account section; inactive accounts cannot perform worker actions.</li>
                  <li>Access is role-based: do not attempt to view or modify complaints or data not assigned/authorized to you.</li>
                  <li>Use respectful, professional language and avoid entering unnecessary sensitive personal information.</li>
                </ul>
              </article>
              <article className="rounded-xl bg-slate-50 p-4">
                <h3 className="font-semibold text-slate-900">Escalation and handoff</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  <li>If a complaint cannot be completed, record the reason clearly in a work note or report.</li>
                  <li>Escalate safety risks, emergencies, or issues outside your authority to the appropriate administrator or authority immediately.</li>
                  <li>Portal updates do not replace emergency reporting or required workplace procedures.</li>
                </ul>
              </article>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}

function AdminDashboard({
  complaints,
  reports,
  profiles,
  currentUserId,
  fullName,
  email,
  isActive,
  requestedRole,
}: RoleDashboardProps) {
  const [activeSection, setActiveSection] = useState<
    "overview" | "complaints" | "reports" | "accounts" | "account" | "guide"
  >("overview");

  const workers = profiles.filter(
    (profile) => profile.role === "worker" && profile.is_active,
  );
  const unassignedCount = complaints.filter(
    (complaint) => !complaint.worker_id,
  ).length;

  const sections: { id: typeof activeSection; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "complaints", label: "Complaints" },
    { id: "reports", label: "Worker reports" },
    { id: "accounts", label: "Accounts" },
    { id: "account", label: "Account" },
    { id: "guide", label: "Guide" },
  ];

  return (
    <main className="staff-dashboard min-h-screen bg-slate-100 px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <DashboardHeader role="admin" fullName={fullName} email={email} />

        <nav
          aria-label="Admin dashboard sections"
          className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
        >
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => setActiveSection(section.id)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                activeSection === section.id
                  ? "bg-blue-700 text-white"
                  : "border border-slate-300 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {section.label}
            </button>
          ))}
        </nav>

        {activeSection === "overview" ? (
          <section aria-label="Admin summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard label="Complaints shown" value={complaints.length} />
            <SummaryCard label="Unassigned complaints" value={unassignedCount} />
            <SummaryCard label="Worker reports shown" value={reports.length} />
            <SummaryCard label="Active workers" value={workers.length} />
          </section>
        ) : null}

        {activeSection === "complaints" ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-5">
              <h2 className="text-xl font-semibold text-slate-950">All complaints</h2>
              <p className="mt-1 text-sm text-slate-500">
                Admins can assign complaints and manage their status.
              </p>
            </div>
            {complaints.length ? (
              <div className="divide-y divide-slate-100">
                {complaints.map((complaint) => {
                  const assignedWorker = profiles.find(
                    (profile) => profile.id === complaint.worker_id,
                  );
                  return (
                    <article className="grid gap-4 px-6 py-5 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,0.8fr)]" key={complaint.id}>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                          Ticket #{complaint.ticket_number} · {complaint.category}
                        </p>
                        <h3 className="mt-1 text-lg font-semibold text-slate-900">{complaint.title}</h3>
                        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                          {complaint.description}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">
                          Priority: {complaint.priority} · {formatDate(complaint.created_at)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Assigned to: {assignedWorker?.full_name || assignedWorker?.email || "Unassigned"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-4">
                        <p className="mb-2 text-sm font-semibold capitalize text-slate-700">
                          Status: {formatStatus(complaint.status)}
                        </p>
                        {complaint.resolution_notes ? (
                          <p className="mb-3 text-sm text-slate-600">
                            Worker note: {complaint.resolution_notes}
                          </p>
                        ) : null}
                        <ComplaintStatusForm complaint={complaint} />
                        <AssignmentForm complaint={complaint} workers={workers} />
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="px-6 py-10 text-sm text-slate-500">No complaints found.</p>
            )}
          </section>
        ) : null}

        {activeSection === "reports" ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-5">
              <h2 className="text-xl font-semibold text-slate-950">Worker reports</h2>
            </div>
            {reports.length ? (
              <div className="divide-y divide-slate-100">
                {reports.map((report) => (
                  <article className="px-6 py-4" key={report.id}>
                    <div className="flex flex-wrap justify-between gap-2">
                      <h3 className="font-semibold capitalize text-slate-900">
                        {report.issue_type}
                      </h3>
                      <span className="text-sm capitalize text-slate-500">{report.status}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                      {report.description}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      {report.complaint_id ? `Complaint ${report.complaint_id} · ` : ""}
                      {formatDate(report.created_at)}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="px-6 py-8 text-sm text-slate-500">No worker reports found.</p>
            )}
          </section>
        ) : null}

        {activeSection === "accounts" ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-5">
              <h2 className="text-xl font-semibold text-slate-950">Accounts</h2>
              <p className="mt-1 text-sm text-slate-500">
                Roles and active status come from trusted profile records.
              </p>
            </div>
            {profiles.length ? (
              <div className="divide-y divide-slate-100">
                {profiles.map((profile) => (
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
                    key={profile.id}
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {profile.full_name || profile.email}
                      </p>
                      <p className="text-sm text-slate-500">{profile.email}</p>
                      {profile.requested_role ? (
                        <p className="mt-1 text-sm font-medium text-amber-700">
                          Requested account type: {profile.requested_role}
                        </p>
                      ) : null}
                    </div>
                    <AccountAccessForm
                      isCurrentUser={profile.id === currentUserId}
                      key={`${profile.id}:${profile.role}:${profile.is_active}:${profile.requested_role ?? ""}`}
                      profile={profile}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-6 py-8 text-sm text-slate-500">No profiles found.</p>
            )}
          </section>
        ) : null}

        {activeSection === "account" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-950">Account</h2>
            <p className="mt-1 text-sm text-slate-500">
              Your administrator account details, access status, responsibilities, and authorities.
            </p>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium text-slate-500">Name</dt>
                <dd className="mt-1 text-slate-900">{fullName || "—"}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Email</dt>
                <dd className="mt-1 text-slate-900">{email}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Role</dt>
                <dd className="mt-1 capitalize text-slate-900">admin</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Account status</dt>
                <dd className="mt-1 text-slate-900">{isActive ? "Active" : "Inactive"}</dd>
              </div>
            </dl>
            {requestedRole ? (
              <p className="mt-4 text-sm font-medium text-amber-700">
                Requested account type on record: {requestedRole}
              </p>
            ) : null}
            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">Responsibilities and authorities</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>View and manage complaints across the system, including status updates and assignments to active workers.</li>
                <li>Review worker reports and monitor resolution progress.</li>
                <li>Manage account access (roles and active status) using trusted profile records and required safeguards.</li>
                <li>Apply changes fairly and securely; protect access boundaries and ensure at least one active admin remains.</li>
              </ul>
            </div>
            <div className="mt-6 border-t border-slate-200 pt-4">
              <SignOutButton />
            </div>
          </section>
        ) : null}

        {activeSection === "guide" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Help center</p>
            <h2 className="mt-1 text-xl font-semibold text-slate-950">Administrator guide</h2>
            <p className="mt-1 text-sm text-slate-500">
              Guidance for complaint management, account administration, and portal governance.
            </p>
            <div className="mt-5 grid gap-4">
              <article className="rounded-xl bg-slate-50 p-4">
                <h3 className="font-semibold text-slate-900">Complaint and assignment management</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  <li>Review all complaints, update statuses accurately, and assign work to active workers.</li>
                  <li>Use worker notes and reports to track progress, blockers, and resolution quality.</li>
                  <li>Ensure assignments and status changes reflect the actual handling state of each complaint.</li>
                </ul>
              </article>
              <article className="rounded-xl bg-slate-50 p-4">
                <h3 className="font-semibold text-slate-900">Account administration</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  <li>Grant User, Worker, or Admin access based on verified responsibilities and least-privilege principles.</li>
                  <li>Activate or deactivate accounts as needed; you cannot remove your own active admin access.</li>
                  <li>Maintain at least one active administrator account at all times.</li>
                </ul>
              </article>
              <article className="rounded-xl bg-slate-50 p-4">
                <h3 className="font-semibold text-slate-900">Rules, privacy, and escalation</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  <li>Handle complaint and account information responsibly; access is role-based and should be limited to legitimate needs.</li>
                  <li>Address misuse, false reporting, or policy violations according to applicable rules and organizational procedures.</li>
                  <li>Escalate urgent safety or emergency matters through the appropriate authorities immediately; portal actions do not replace emergency response.</li>
                </ul>
              </article>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}

export function RoleDashboard(props: RoleDashboardProps) {
  if (props.role === "user") {
    return (
      <ComplaintDashboard
        complaints={props.complaints}
        email={props.email}
        fullName={props.fullName}
        requestedRole={props.requestedRole}
        role={props.role}
      />
    );
  }

  if (props.role === "worker") {
    return <WorkerDashboard {...props} />;
  }

  return <AdminDashboard {...props} />;
}

"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createComplaint, type ComplaintActionState } from "@/app/dashboard/complaint-actions";
import { SignOutButton } from "@/app/dashboard/sign-out-button";
import type {
  Complaint,
  ProfileRole,
  RequestedProfileRole,
} from "@/lib/supabase/database.types";

type ComplaintDashboardProps = {
  complaints: Complaint[];
  fullName: string;
  email: string;
  role: ProfileRole;
  requestedRole: RequestedProfileRole | null;
};

type Filter = "All" | "Pending" | "Assigned" | "Resolved" | "Closed";
type Tab = "Complaints" | "Guide" | "Account";

const filters: Filter[] = ["All", "Pending", "Assigned", "Resolved", "Closed"];
const initialActionState: ComplaintActionState = {};

function getFilterStatus(filter: Filter, complaint: Complaint) {
  switch (filter) {
    case "All":
      return true;
    case "Assigned":
      return complaint.status === "in_progress";
    case "Resolved":
      return complaint.status === "resolved";
    case "Closed":
      return complaint.status === "closed";
    default:
      return complaint.status === "pending";
  }
}

function formatStatus(status: Complaint["status"]) {
  if (status === "in_progress") return "Assigned";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function ComplaintIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M4 8.5h16v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-10Z" />
      <path d="M4 9l2.2-4h11.6L20 9M9 12h6l-1 2h-4l-1-2Z" />
    </svg>
  );
}

function ComplaintForm({
  onCancel,
}: {
  onCancel: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    createComplaint,
    initialActionState,
  );
  const router = useRouter();
  const handledSuccess = useRef(false);

  useEffect(() => {
    if (state.success && !handledSuccess.current) {
      handledSuccess.current = true;
      router.refresh();
      onCancel();
    }
  }, [onCancel, router, state.success]);

  return (
    <form action={formAction}>
      <div className="complaint-form-field">
        <label htmlFor="complaint-title">Subject</label>
        <input
          autoComplete="off"
          id="complaint-title"
          maxLength={120}
          name="title"
          placeholder="Briefly describe the issue"
          required
        />
      </div>

      <div className="complaint-form-row">
        <div className="complaint-form-field">
          <label htmlFor="complaint-category">Category</label>
          <select id="complaint-category" name="category" required defaultValue="">
            <option disabled value="">
              Select a category
            </option>
            <option value="Facility">Facility</option>
            <option value="Maintenance">Maintenance</option>
            <option value="IT support">IT support</option>
            <option value="Safety">Safety</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div className="complaint-form-field">
          <label htmlFor="complaint-priority">Priority</label>
          <select id="complaint-priority" name="priority" defaultValue="medium">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
      </div>

      <div className="complaint-form-field">
        <label htmlFor="complaint-description">Details</label>
        <textarea
          id="complaint-description"
          maxLength={2000}
          name="description"
          placeholder="Add details that will help us resolve this issue"
          required
          rows={5}
        />
      </div>

      <div className="complaint-form-field">
        <label htmlFor="complaint-evidence">Evidence (optional)</label>
        <input
          accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
          id="complaint-evidence"
          name="evidence"
          type="file"
        />
        <span className="complaint-field-help">Images or PDF, up to 10 MB.</span>
      </div>

      {state.error ? (
        <p className="complaint-form-error" aria-live="polite">
          {state.error}
        </p>
      ) : null}

      <div className="complaint-dialog-actions">
        <button className="complaint-button" onClick={onCancel} type="button">
          Cancel
        </button>
        <button className="complaint-button complaint-button-primary" disabled={pending} type="submit">
          {pending ? "Submitting..." : "Submit complaint"}
        </button>
      </div>
    </form>
  );
}

export function ComplaintDashboard({
  complaints: initialComplaints,
  fullName,
  email,
  role,
  requestedRole,
}: ComplaintDashboardProps) {
  const [activeFilter, setActiveFilter] = useState<Filter>("All");
  const [activeTab, setActiveTab] = useState<Tab>("Complaints");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const complaints = initialComplaints;

  useEffect(() => {
    if (!isDialogOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsDialogOpen(false);
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isDialogOpen]);

  const visibleComplaints = complaints.filter((complaint) =>
    getFilterStatus(activeFilter, complaint),
  );
  const resolvedCount = complaints.filter(
    (complaint) => complaint.status === "resolved",
  ).length;
  const accountName = fullName || email || "Your account";
  const inProgressCount = complaints.filter(
    (complaint) => complaint.status === "in_progress",
  ).length;

  return (
    <div className="complaint-app">
      <header className="complaint-portal-header">
        <Link aria-label="BFC-NOOBS complaint portal" className="complaint-portal-brand" href="/dashboard">
          <span aria-hidden="true">B</span>
          <span>
            BFC-NOOBS
            <small>COMMUNITY SERVICE DESK</small>
          </span>
        </Link>
        <p className="complaint-portal-status">
          <span aria-hidden="true" />
          COMPLAINT PORTAL
        </p>
      </header>
      <main className="complaint-main">
        {activeTab === "Complaints" ? (
          <>
            <header className="complaint-heading">
              <div>
                <p className="complaint-kicker">BFC-NOOBS · COMMUNITY SERVICE DESK</p>
                <h1>My Complaints</h1>
                <p>Your requests, updates, and resolution history.</p>
              </div>
              <div className="complaint-heading-desktop">
                <span>Signed in as {fullName || email}</span>
              </div>
            </header>

            <section className="complaint-summary" aria-label="Complaint summary">
              <div className="complaint-summary-stats">
                <div>
                  <strong>{complaints.length}</strong>
                  <span>Recent complaints</span>
                </div>
                <div>
                  <strong>{inProgressCount}</strong>
                  <span className="complaint-stat-progress">In progress</span>
                </div>
                <div>
                  <strong>{resolvedCount}</strong>
                  <span className="complaint-stat-resolved">Resolved</span>
                </div>
              </div>
              <p>Showing your latest complaints and their current status.</p>
            </section>

            <nav className="complaint-filters" aria-label="Filter complaints">
              {filters.map((filter) => {
                const count = complaints.filter((complaint) =>
                  getFilterStatus(filter, complaint),
                ).length;
                return (
                  <button
                    aria-pressed={activeFilter === filter}
                    className={activeFilter === filter ? "active" : ""}
                    key={filter}
                    onClick={() => setActiveFilter(filter)}
                    type="button"
                  >
                    {filter} ({count})
                  </button>
                );
              })}
            </nav>

            {visibleComplaints.length > 0 ? (
              <section className="complaint-list" aria-label="Your complaints">
                {visibleComplaints.map((complaint) => (
                  <article className="complaint-card" key={complaint.id}>
                    <div className="complaint-card-top">
                      <div>
                        <p className="complaint-ticket-number">
                          Ticket #{complaint.ticket_number}
                        </p>
                        <h2>{complaint.title}</h2>
                      </div>
                      <span
                        className={`complaint-status complaint-status-${complaint.status}`}
                      >
                        {formatStatus(complaint.status)}
                      </span>
                    </div>
                    <p className="complaint-card-description">{complaint.description}</p>
                    <div className="complaint-card-meta">
                      <span>{complaint.category}</span>
                      <span>Priority: {complaint.priority}</span>
                      <time dateTime={complaint.created_at}>
                        {new Intl.DateTimeFormat("en", {
                          dateStyle: "medium",
                        }).format(new Date(complaint.created_at))}
                      </time>
                    </div>
                    {complaint.attachment_path ? (
                      <a
                        className="complaint-attachment"
                        href={complaint.attachment_path}
                        rel="noreferrer"
                        target="_blank"
                      >
                        View evidence
                      </a>
                    ) : null}
                    {complaint.resolution_notes ? (
                      <p className="complaint-resolution">
                        Worker update: {complaint.resolution_notes}
                      </p>
                    ) : null}
                  </article>
                ))}
              </section>
            ) : (
              <section className="complaint-empty" aria-live="polite">
                <span className="complaint-empty-icon">
                  <ComplaintIcon />
                </span>
                <h2>
                  {complaints.length === 0
                    ? "No complaints logged"
                    : `No ${activeFilter.toLowerCase()} complaints`}
                </h2>
                <p>
                  {complaints.length === 0
                    ? "You have not submitted any workplace or facility tickets yet."
                    : "There are no complaints with this status. Choose another filter to see your submissions."}
                </p>
                {complaints.length === 0 ? (
                  <button
                    className="complaint-button"
                    onClick={() => setIsDialogOpen(true)}
                    type="button"
                  >
                    Submit complaint
                  </button>
                ) : null}
              </section>
            )}
          </>
        ) : activeTab === "Guide" ? (
          <section className="complaint-secondary-page complaint-guide-page">
            <header className="complaint-guide-header">
              <p className="complaint-guide-eyebrow">Help center</p>
              <h1>Complaint guide</h1>
              <p className="complaint-guide-intro">
                Use this guide to submit clear complaints, follow portal rules, and
                understand how your request moves from submission to resolution.
              </p>
            </header>

            <div className="complaint-guide-sections">
              <section className="complaint-guide-section" aria-labelledby="guide-submit">
                <h2 id="guide-submit">How to submit a complaint</h2>
                <ol className="complaint-guide-steps">
                  <li>Open the Complaints tab and select the add (+) button.</li>
                  <li>
                    Enter a clear subject, choose the correct category, and select a
                    priority that reflects the impact of the issue.
                  </li>
                  <li>
                    Describe what happened, where it happened, and when it started.
                    Include any steps already taken, if relevant.
                  </li>
                  <li>
                    Attach evidence if available, then submit the complaint and track
                    updates from the Complaints tab.
                  </li>
                </ol>
              </section>

              <section className="complaint-guide-section" aria-labelledby="guide-include">
                <h2 id="guide-include">What to include</h2>
                <ul>
                  <li>
                    <strong>Subject:</strong> a short summary of the problem (for
                    example, &quot;Broken water cooler in Block B&quot;).
                  </li>
                  <li>
                    <strong>Category:</strong> Facility, Maintenance, IT support,
                    Safety, or Other.
                  </li>
                  <li>
                    <strong>Location/details:</strong> room, floor, area, asset, or
                    service affected.
                  </li>
                  <li>
                    <strong>Impact:</strong> who is affected and whether work,
                    access, or safety is disrupted.
                  </li>
                  <li>
                    <strong>Timeline:</strong> when you first noticed the issue and
                    whether it is ongoing.
                  </li>
                </ul>
              </section>

              <section className="complaint-guide-section" aria-labelledby="guide-priority">
                <h2 id="guide-priority">Priority levels</h2>
                <ul>
                  <li>
                    <strong>Low:</strong> minor issue with limited impact and no
                    immediate risk.
                  </li>
                  <li>
                    <strong>Medium:</strong> issue causing inconvenience or delay
                    that should be addressed in normal course.
                  </li>
                  <li>
                    <strong>High:</strong> urgent issue with significant impact, a
                    safety concern, or a problem blocking important work. For
                    emergencies or immediate danger, contact the appropriate
                    emergency or workplace authority right away in addition to
                    submitting a complaint.
                  </li>
                </ul>
              </section>

              <section className="complaint-guide-section" aria-labelledby="guide-status">
                <h2 id="guide-status">Complaint status and tracking</h2>
                <ul>
                  <li>
                    <strong>Pending:</strong> your complaint has been submitted and
                    is awaiting review or assignment.
                  </li>
                  <li>
                    <strong>Assigned / In progress:</strong> the complaint is being
                    handled by the responsible team or worker.
                  </li>
                  <li>
                    <strong>Resolved:</strong> action has been taken. Review any
                    worker update or resolution notes provided.
                  </li>
                  <li>
                    <strong>Closed:</strong> the complaint record is complete. If the
                    issue continues, submit a new complaint with updated details.
                  </li>
                </ul>
              </section>

              <section className="complaint-guide-section" aria-labelledby="guide-rules">
                <h2 id="guide-rules">Rules and regulations</h2>
                <ul>
                  <li>Provide accurate, truthful, and complete information.</li>
                  <li>
                    Submit one complaint per issue so it can be tracked and resolved
                    properly. Use updates or a new complaint only when there is new
                    information or a separate issue.
                  </li>
                  <li>
                    Use respectful and professional language. Harassment, threats,
                    abusive content, or discriminatory remarks are not allowed.
                  </li>
                  <li>
                    Do not submit false, misleading, malicious, or duplicate
                    complaints.
                  </li>
                  <li>
                    Do not misuse the portal for spam, unrelated requests, or
                    unauthorized promotion.
                  </li>
                  <li>
                    Do not include passwords, private credentials, or unnecessary
                    sensitive personal information in complaint details or
                    attachments.
                  </li>
                  <li>
                    Complaints may be reviewed, assigned, updated, or acted on by
                    authorized administrators and workers according to their role and
                    portal access.
                  </li>
                </ul>
              </section>

              <section className="complaint-guide-section" aria-labelledby="guide-evidence">
                <h2 id="guide-evidence">Evidence and attachments</h2>
                <ul>
                  <li>Evidence is optional but recommended when it helps explain the issue.</li>
                  <li>
                    Supported files: JPEG, PNG, WebP, GIF, or PDF (up to 10 MB).
                  </li>
                  <li>
                    Attach only relevant material and avoid sharing personal data of
                    others unless it is necessary to report the issue.
                  </li>
                  <li>
                    If an attachment cannot be uploaded, submit the complaint with as
                    much detail as possible and share supporting material through the
                    appropriate official channel if requested.
                  </li>
                </ul>
              </section>

              <section className="complaint-guide-section" aria-labelledby="guide-privacy">
                <h2 id="guide-privacy">Privacy, conduct, and fair use</h2>
                <ul>
                  <li>
                    Complaint information is used to review, manage, and resolve the
                    reported issue within the portal.
                  </li>
                  <li>
                    Access to complaints and account information is role-based and
                    limited to authorized users.
                  </li>
                  <li>
                    Misuse of the complaint system, including false reporting or abuse
                    of others, may result in account or access restrictions in line
                    with applicable policies.
                  </li>
                </ul>
              </section>

              <section className="complaint-guide-section" aria-labelledby="guide-escalation">
                <h2 id="guide-escalation">Response and escalation</h2>
                <ul>
                  <li>Check the Complaints tab regularly for status changes and worker updates.</li>
                  <li>
                    If an issue is urgent, time-sensitive, or affects safety, contact
                    your workplace administrator or the relevant authority
                    immediately. Portal submission does not replace emergency
                    reporting.
                  </li>
                  <li>
                    If a complaint is closed but the problem persists, submit a new
                    complaint with the latest details and any new evidence.
                  </li>
                </ul>
              </section>
            </div>
          </section>
        ) : (
          <section className="complaint-account-page">
            <div className="complaint-account-panel">
              <p className="complaint-account-eyebrow">ACCOUNT / PROFILE</p>
              <div className="complaint-account-identity">
                <span aria-hidden="true" className="complaint-account-avatar">
                  {accountName.charAt(0).toUpperCase()}
                </span>
                <div>
                  <h1>{accountName}</h1>
                  <p>{email}</p>
                </div>
              </div>
              <div className="complaint-account-details">
                <div className="complaint-account-detail">
                  <span>Account type</span>
                  <strong className="complaint-role-badge">{role}</strong>
                </div>
                <div className="complaint-account-detail">
                  <span>Account status</span>
                  <strong>Active</strong>
                </div>
              </div>
              {requestedRole ? (
                <p className="complaint-request-note">
                  Your request for {requestedRole} access is awaiting administrator approval.
                </p>
              ) : null}
              <div className="complaint-account-signout">
                <SignOutButton />
              </div>
            </div>
          </section>
        )}
      </main>

      <nav className="complaint-bottom-nav" aria-label="Main navigation">
        {(["Complaints", "Guide", "Account"] as const).map((tab) => (
          <button
            aria-current={activeTab === tab ? "page" : undefined}
            className={activeTab === tab ? "active" : ""}
            key={tab}
            onClick={() => setActiveTab(tab)}
            type="button"
          >
            {tab === "Complaints" ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <rect x="5" y="3.5" width="14" height="18" rx="2" />
                <path d="M9 3.5h6v3H9zM8.5 11h7M8.5 15h7M8.5 18h4" />
              </svg>
            ) : tab === "Guide" ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <path d="M3.5 5.5A2.5 2.5 0 0 1 6 3h5v17H6a2.5 2.5 0 0 0-2.5 2V5.5ZM20.5 5.5A2.5 2.5 0 0 0 18 3h-5v17h5a2.5 2.5 0 0 1 2.5 2V5.5Z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <circle cx="12" cy="8" r="3.5" />
                <path d="M5 20v-1.5a7 7 0 0 1 14 0V20H5Z" />
              </svg>
            )}
            <span>{tab}</span>
          </button>
        ))}
        <button
          aria-label="Submit a complaint"
          className="complaint-add-button"
          onClick={() => setIsDialogOpen(true)}
          type="button"
        >
          <span aria-hidden="true">+</span>
        </button>
      </nav>

      {isDialogOpen ? (
        <div
          className="complaint-dialog-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsDialogOpen(false);
          }}
        >
          <section
            aria-describedby="complaint-dialog-description"
            aria-labelledby="complaint-dialog-title"
            aria-modal="true"
            className="complaint-dialog"
            role="dialog"
          >
            <header className="complaint-dialog-header">
              <div>
                <h2 id="complaint-dialog-title">Submit a complaint</h2>
                <p id="complaint-dialog-description">Tell us what needs attention.</p>
              </div>
              <button
                aria-label="Close"
                className="complaint-close-button"
                onClick={() => setIsDialogOpen(false)}
                type="button"
              >
                ×
              </button>
            </header>
            <ComplaintForm onCancel={() => setIsDialogOpen(false)} />
          </section>
        </div>
      ) : null}
    </div>
  );
}

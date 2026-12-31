"use client";

import { useCallback, useMemo, useState } from "react";
import type {
  AuditEvent,
  BlockerReason,
  BlockerReport,
  Complaint,
  ComplaintComment,
  ComplaintPriority,
  ComplaintStatus,
  Profile,
  Role,
} from "../types";
import { MOCK_COMPLAINTS, MOCK_PROFILES } from "../mock-data";

export interface UseComplaintsOptions {
  initialComplaints?: Complaint[];
  initialProfiles?: Profile[];
}

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function makeAudit(
  complaintId: string,
  actorName: string,
  actorRole: Role,
  action: string,
  note?: string,
): AuditEvent {
  return { id: uid("audit"), complaintId, actorName, actorRole, action, note, createdAt: nowIso() };
}

/**
 * Complaints state hook with rich mock data.
 * Supabase integration points:
 * - Replace initialComplaints with rows from `complaints` + joins.
 * - Replace mutation handlers with Supabase inserts/updates and revalidation.
 * - Add realtime subscriptions in useEffect for live updates.
 */
export function useComplaints(options: UseComplaintsOptions = {}) {
  const [complaints, setComplaints] = useState<Complaint[]>(
    options.initialComplaints ?? MOCK_COMPLAINTS,
  );
  const [previousInitialComplaints, setPreviousInitialComplaints] = useState(
    options.initialComplaints,
  );
  const [profiles, setProfiles] = useState<Profile[]>(
    options.initialProfiles ?? MOCK_PROFILES,
  );

  if (
    options.initialComplaints &&
    options.initialComplaints !== previousInitialComplaints
  ) {
    setPreviousInitialComplaints(options.initialComplaints);
    setComplaints(options.initialComplaints);
  }

  const workers = useMemo(() => profiles.filter((p) => p.role === "worker" && p.isActive), [profiles]);

  const updateComplaint = useCallback((id: string, updater: (c: Complaint) => Complaint) => {
    setComplaints((prev) => prev.map((c) => (c.id === id ? updater(c) : c)));
  }, []);

  const updateProfile = useCallback(
    (id: string, update: Partial<Pick<Profile, "role" | "isActive">>) => {
      setProfiles((prev) =>
        prev.map((profile) =>
          profile.id === id ? { ...profile, ...update } : profile,
        ),
      );
    },
    [],
  );

  const addComplaint = useCallback(
    (input: {
      title: string;
      category: string;
      priority: ComplaintPriority;
      description: string;
      attachmentName?: string | null;
      submittedBy: string;
      submittedById: string;
    }) => {
      const id = uid("c");
      const ticketNumber = Math.max(1000, ...complaints.map((c) => c.ticketNumber)) + 1;
      const createdAt = nowIso();
      const complaint: Complaint = {
        id,
        ticketNumber,
        title: input.title,
        category: input.category,
        priority: input.priority,
        status: "pending",
        description: input.description,
        submittedBy: input.submittedBy,
        submittedById: input.submittedById,
        assignedTo: null,
        assignedToId: null,
        createdAt,
        updatedAt: createdAt,
        attachmentName: input.attachmentName ?? null,
        comments: [],
        auditTrail: [makeAudit(id, input.submittedBy, "user", "Complaint submitted")],
      };
      setComplaints((prev) => [complaint, ...prev]);
      return complaint;
    },
    [complaints],
  );

  const assignComplaint = useCallback(
    (complaintId: string, workerId: string, actorName: string) => {
      const worker = workers.find((w) => w.id === workerId);
      if (!worker) return;
      updateComplaint(complaintId, (c) => ({
        ...c,
        assignedTo: worker.fullName,
        assignedToId: worker.id,
        status: c.status === "pending" ? "in_progress" : c.status,
        updatedAt: nowIso(),
        auditTrail: [
          ...c.auditTrail,
          makeAudit(c.id, actorName, "admin", `Assigned to ${worker.fullName}`),
        ],
      }));
    },
    [updateComplaint, workers],
  );

  const updatePriority = useCallback(
    (complaintId: string, priority: ComplaintPriority, actorName: string) => {
      updateComplaint(complaintId, (c) => ({
        ...c,
        priority,
        updatedAt: nowIso(),
        auditTrail: [...c.auditTrail, makeAudit(c.id, actorName, "admin", `Priority changed to ${priority}`)],
      }));
    },
    [updateComplaint],
  );

  const updateStatus = useCallback(
    (
      complaintId: string,
      status: ComplaintStatus,
      actorName: string,
      actorRole: Role,
      note?: string,
      resolutionImagePath?: string,
      workLog?: string,
    ) => {
      updateComplaint(complaintId, (c) => ({
        ...c,
        status,
        updatedAt: nowIso(),
        resolutionNotes: status === "resolved" ? (note ?? c.resolutionNotes ?? null) : c.resolutionNotes,
        resolutionImagePath:
          status === "resolved"
            ? resolutionImagePath ?? c.resolutionImagePath ?? null
            : c.resolutionImagePath,
        blocker: status === "blocked" ? c.blocker : status === "resolved" ? null : c.blocker,
        workLogs:
          status === "resolved" && workLog?.trim()
            ? [
                ...(c.workLogs ?? []),
                {
                  id: uid("work-log"),
                  complaintId: c.id,
                  workerId: actorRole === "worker" ? c.assignedToId ?? "" : "",
                  note: workLog.trim(),
                  createdAt: nowIso(),
                },
              ]
            : c.workLogs,
        auditTrail: [
          ...c.auditTrail,
          makeAudit(c.id, actorName, actorRole, `Status changed to ${status.replace("_", " ")}`, note),
        ],
      }));
    },
    [updateComplaint],
  );

  const reportBlocker = useCallback(
    (complaintId: string, workerId: string, workerName: string, reason: BlockerReason, notes: string) => {
      const blocker: BlockerReport = {
        id: uid("blk"),
        complaintId,
        workerId,
        workerName,
        reason,
        notes,
        status: "open",
        createdAt: nowIso(),
      };
      updateComplaint(complaintId, (c) => ({
        ...c,
        status: "blocked",
        blocker,
        updatedAt: nowIso(),
        auditTrail: [
          ...c.auditTrail,
          makeAudit(c.id, workerName, "worker", "Reported blocker", `${reason}${notes ? ` - ${notes}` : ""}`),
        ],
      }));
    },
    [updateComplaint],
  );

  const resolveBlocker = useCallback(
    (complaintId: string, actorName: string) => {
      updateComplaint(complaintId, (c) => ({
        ...c,
        status: "in_progress",
        blocker: c.blocker ? { ...c.blocker, status: "resolved" } : c.blocker,
        updatedAt: nowIso(),
        auditTrail: [...c.auditTrail, makeAudit(c.id, actorName, "admin", "Blocker resolved, moved to in progress")],
      }));
    },
    [updateComplaint],
  );

  const addComment = useCallback(
    (complaintId: string, authorId: string, authorName: string, authorRole: Role, message: string, internal = false) => {
      const comment: ComplaintComment = {
        id: uid("cmt"),
        complaintId,
        authorId,
        authorName,
        authorRole,
        message,
        createdAt: nowIso(),
        internal,
      };
      updateComplaint(complaintId, (c) => ({
        ...c,
        updatedAt: nowIso(),
        comments: [...c.comments, comment],
        auditTrail: [...c.auditTrail, makeAudit(c.id, authorName, authorRole, internal ? "Added internal note" : "Added comment")],
      }));
    },
    [updateComplaint],
  );

  const rateResolution = useCallback(
    (complaintId: string, rating: number, feedback: string, actorName: string) => {
      updateComplaint(complaintId, (c) => ({
        ...c,
        rating,
        feedback,
        status: "closed",
        updatedAt: nowIso(),
        auditTrail: [...c.auditTrail, makeAudit(c.id, actorName, "user", `Rated resolution ${rating}/5 and confirmed closure`)],
      }));
    },
    [updateComplaint],
  );

  const stats = useMemo(() => {
    const total = complaints.length;
    const pending = complaints.filter((c) => c.status === "pending").length;
    const inProgress = complaints.filter((c) => c.status === "in_progress").length;
    const blocked = complaints.filter((c) => c.status === "blocked").length;
    const resolved = complaints.filter((c) => c.status === "resolved" || c.status === "closed").length;
    return { total, pending, inProgress, blocked, resolved };
  }, [complaints]);

  return {
    complaints,
    setComplaints,
    profiles,
    setProfiles,
    workers,
    stats,
    addComplaint,
    assignComplaint,
    updatePriority,
    updateStatus,
    reportBlocker,
    resolveBlocker,
    addComment,
    rateResolution,
    updateProfile,
  };
}

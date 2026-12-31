export type Role = "admin" | "worker" | "user";

export type ComplaintStatus =
  | "pending"
  | "in_progress"
  | "blocked"
  | "resolved"
  | "closed";

export type ComplaintPriority = "low" | "medium" | "high";

export type BlockerReason =
  | "Missing info"
  | "Need Admin approval"
  | "Resource shortage"
  | "Other";

export interface ComplaintComment {
  id: string;
  complaintId: string;
  authorId: string;
  authorName: string;
  authorRole: Role;
  message: string;
  createdAt: string;
  internal?: boolean;
}

export interface AuditEvent {
  id: string;
  complaintId: string;
  actorName: string;
  actorRole: Role;
  action: string;
  note?: string;
  createdAt: string;
}

export interface BlockerReport {
  id: string;
  complaintId: string;
  workerId: string;
  workerName: string;
  reason: BlockerReason;
  notes: string;
  status: "open" | "acknowledged" | "resolved";
  createdAt: string;
}

export interface ComplaintWorkLog {
  id: string;
  complaintId: string;
  workerId: string;
  note: string;
  createdAt: string;
}

export interface Complaint {
  id: string;
  ticketNumber: number;
  title: string;
  category: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  description: string;
  submittedBy: string;
  submittedById: string;
  submittedByEmail?: string | null;
  assignedTo: string | null;
  assignedToId: string | null;
  createdAt: string;
  updatedAt: string;
  attachmentName?: string | null;
  attachmentPath?: string | null;
  resolutionNotes?: string | null;
  resolutionImagePath?: string | null;
  rating?: number | null;
  feedback?: string | null;
  comments: ComplaintComment[];
  auditTrail: AuditEvent[];
  blocker?: BlockerReport | null;
  workLogs?: ComplaintWorkLog[];
}

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  isActive: boolean;
}

export interface DashboardUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
}

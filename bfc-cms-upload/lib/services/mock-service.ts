import type {
  AuthSession,
  ComplaintCommentRecord,
  ComplaintRecord,
  ServiceUser,
  UserRole,
} from "./types";

const DEMO_USERS: Record<UserRole, AuthSession["user"]> = {
  admin: {
    id: "admin-1",
    fullName: "Avery Morgan",
    email: "avery.morgan@bfc-noobs.com",
    role: "admin",
  },
  worker: {
    id: "worker-1",
    fullName: "Jordan Lee",
    email: "jordan.lee@bfc-noobs.com",
    role: "worker",
  },
  user: {
    id: "user-1",
    fullName: "Sam Rivera",
    email: "sam.rivera@bfc-noobs.com",
    role: "user",
  },
};

export function createDemoSession(role: UserRole): AuthSession {
  return {
    accessToken: `demo-${role}`,
    user: DEMO_USERS[role],
  };
}

export function getDemoRoute(role: UserRole) {
  return `/${role}`;
}

export function createDemoComplaint(
  input: Omit<
    ComplaintRecord,
    "id" | "ticket_number" | "created_at" | "updated_at"
  >,
): ComplaintRecord {
  const now = new Date().toISOString();
  return {
    ...input,
    id: `demo-complaint-${Date.now()}`,
    ticket_number: 10_000 + (Date.now() % 1_000),
    created_at: now,
    updated_at: now,
  };
}

export function createDemoComment(
  input: Omit<ComplaintCommentRecord, "id" | "created_at">,
): ComplaintCommentRecord {
  return {
    ...input,
    id: `demo-comment-${Date.now()}`,
    created_at: new Date().toISOString(),
  };
}

export function assignDemoComplaint(
  complaint: ComplaintRecord,
  worker: ServiceUser,
): ComplaintRecord {
  return {
    ...complaint,
    worker_id: worker.id,
    status: complaint.status === "pending" ? "in_progress" : complaint.status,
    updated_at: new Date().toISOString(),
  };
}
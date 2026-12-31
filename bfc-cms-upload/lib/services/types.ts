export type UserRole = "admin" | "worker" | "user";

export interface ServiceUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface ProfileRecord {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ComplaintCommentRecord {
  id: string;
  complaint_id: string;
  author_id: string;
  author_name: string;
  author_role: UserRole;
  message: string;
  internal: boolean;
  created_at: string;
}

export interface WorkerReportRecord {
  id: string;
  worker_id: string;
  complaint_id: string;
  issue_type: string;
  description: string;
  status: "open" | "acknowledged" | "resolved";
  created_at: string;
  updated_at: string;
}

export interface ComplaintRecord {
  id: string;
  ticket_number: number;
  user_id: string;
  worker_id: string | null;
  title: string;
  category: string;
  priority: "low" | "medium" | "high";
  description: string;
  attachment_path: string | null;
  status: "pending" | "in_progress" | "blocked" | "resolved" | "closed";
  resolution_notes: string | null;
  resolution_image_path: string | null;
  rating: number | null;
  feedback: string | null;
  created_at: string;
  updated_at: string;
}

export interface ComplaintWorkLogRecord {
  id: string;
  complaint_id: string;
  worker_id: string;
  note: string;
  created_at: string;
}

export interface AuthSession {
  accessToken: string;
  user: ServiceUser;
}
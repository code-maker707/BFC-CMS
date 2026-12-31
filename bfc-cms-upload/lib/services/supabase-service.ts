import { createClient } from "@/lib/supabase/client";
import type {
  ComplaintCommentRecord,
  ComplaintRecord,
  ComplaintWorkLogRecord,
  ProfileRecord,
  UserRole,
  WorkerReportRecord,
} from "./types";

export interface CreateComplaintInput {
  user_id: string;
  title: string;
  category: string;
  priority: ComplaintRecord["priority"];
  description: string;
  attachment_path?: string | null;
}

export interface AddCommentInput {
  complaint_id: string;
  author_id: string;
  author_name: string;
  author_role: UserRole;
  message: string;
  internal?: boolean;
}

export interface ReportBlockerInput {
  worker_id: string;
  complaint_id: string;
  issue_type: string;
  description: string;
}

export interface AddWorkLogInput {
  complaint_id: string;
  worker_id: string;
  note: string;
}

export async function getSessionProfile() {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { user: null, profile: null, error: authError?.message ?? "No session" };
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active, created_at, updated_at")
    .eq("id", user.id)
    .maybeSingle();

  return {
    user,
    profile: (data as ProfileRecord | null) ?? null,
    error: error?.message ?? null,
  };
}

export async function getComplaintsForRole(
  _role: UserRole,
  _userId: string,
): Promise<ComplaintRecord[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("complaints")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as ComplaintRecord[];
}

export async function createComplaint(
  input: CreateComplaintInput,
): Promise<ComplaintRecord> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("complaints")
    .insert({
      user_id: input.user_id,
      title: input.title,
      category: input.category,
      priority: input.priority,
      description: input.description,
      attachment_path: input.attachment_path ?? null,
      status: "pending",
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as ComplaintRecord;
}

export async function assignComplaint(
  complaintId: string,
  workerId: string,
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("complaints")
    .update({ worker_id: workerId, status: "in_progress" })
    .eq("id", complaintId);
  if (error) throw new Error(error.message);
}

export async function updateComplaintStatus(
  complaintId: string,
  status: ComplaintRecord["status"],
  resolutionNotes?: string | null,
  resolutionImagePath?: string | null,
): Promise<void> {
  const supabase = createClient();
  const update: Partial<ComplaintRecord> = { status };
  if (resolutionNotes !== undefined) update.resolution_notes = resolutionNotes;
  if (resolutionImagePath !== undefined) {
    update.resolution_image_path = resolutionImagePath;
  }
  const { error } = await supabase
    .from("complaints")
    .update(update)
    .eq("id", complaintId);
  if (error) throw new Error(error.message);
}

export async function reportBlocker(
  input: ReportBlockerInput,
): Promise<WorkerReportRecord> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("worker_reports")
    .insert({
      worker_id: input.worker_id,
      complaint_id: input.complaint_id,
      issue_type: input.issue_type,
      description: input.description,
      status: "open",
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  const { error: statusError } = await supabase
    .from("complaints")
    .update({ status: "blocked" })
    .eq("id", input.complaint_id);
  if (statusError) throw new Error(statusError.message);
  return data as WorkerReportRecord;
}

export async function addComment(
  input: AddCommentInput,
): Promise<ComplaintCommentRecord> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("complaint_comments")
    .insert({
      complaint_id: input.complaint_id,
      author_id: input.author_id,
      author_name: input.author_name,
      author_role: input.author_role,
      message: input.message,
      internal: input.internal ?? false,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as ComplaintCommentRecord;
}

export async function addWorkLog(
  input: AddWorkLogInput,
): Promise<ComplaintWorkLogRecord> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("complaint_work_logs")
    .insert({
      complaint_id: input.complaint_id,
      worker_id: input.worker_id,
      note: input.note,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as ComplaintWorkLogRecord;
}

export async function rateResolution(
  complaintId: string,
  rating: number,
  feedback: string,
): Promise<void> {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("Rating must be an integer from 1 to 5.");
  }
  const supabase = createClient();
  const { error } = await supabase
    .from("complaints")
    .update({ rating, feedback, status: "closed" })
    .eq("id", complaintId);
  if (error) throw new Error(error.message);
}

export async function updateProfileAccess(
  profileId: string,
  role: UserRole,
  isActive: boolean,
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ role, is_active: isActive })
    .eq("id", profileId);
  if (error) throw new Error(error.message);
}

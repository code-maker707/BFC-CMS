"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { createActionClient } from "@/lib/supabase/actions";
import type {
  ComplaintStatus,
  Database,
  ProfileRole,
} from "@/lib/supabase/database.types";
import { getSupabaseConfig, isSupabaseConfigured } from "@/lib/supabase/env";

export type DashboardActionState = {
  error?: string;
  success?: string;
};

const complaintStatuses: ComplaintStatus[] = [
  "pending",
  "in_progress",
  "blocked",
  "resolved",
  "closed",
];

function isComplaintStatus(value: string): value is ComplaintStatus {
  return complaintStatuses.some((status) => status === value);
}

function isProfileRole(value: string): value is ProfileRole {
  return value === "user" || value === "worker" || value === "admin";
}

function revalidateDashboardPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/admin");
  revalidatePath("/user");
  revalidatePath("/worker");
}

function getServiceRoleClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return { error: "Account invitations and permanent removal require SUPABASE_SERVICE_ROLE_KEY to be configured on the server." };
  }

  const { url } = getSupabaseConfig();
  return {
    supabase: createSupabaseClient<Database>(url, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    }),
  };
}

async function getActor(allowedRoles: ProfileRole[]) {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured for this environment." };
  }

  const supabase = await createActionClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Your session has expired. Sign in again." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Unable to verify dashboard action permissions:", profileError.message);
    return { error: "We could not verify your account. Please try again." };
  }

  if (
    !profile ||
    !profile.is_active ||
    !allowedRoles.includes(profile.role)
  ) {
    return { error: "Your account is not allowed to perform this action." };
  }

  return { supabase, user, profile };
}

export async function updateComplaintStatus(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const complaintId = formData.get("complaint_id");
  const statusValue = formData.get("status");

  if (
    typeof complaintId !== "string" ||
    !complaintId ||
    typeof statusValue !== "string" ||
    !isComplaintStatus(statusValue)
  ) {
    return { error: "Select a valid complaint status." };
  }

  const actor = await getActor(["admin"]);
  if ("error" in actor) return { error: actor.error };

  const statusUpdate = actor.supabase
    .from("complaints")
    .update({ status: statusValue })
    .eq("id", complaintId);
  const { data: updatedComplaint, error: updateError } = await statusUpdate
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("Unable to update complaint status:", updateError.message);
    return { error: "The status was not updated. Check your account permissions and try again." };
  }

  if (!updatedComplaint) {
    return { error: "The complaint was not updated. Check your account permissions and try again." };
  }

  revalidateDashboardPaths();
  return { success: "Complaint status updated." };
}

export async function updateAssignedComplaint(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const complaintId = formData.get("complaint_id");
  const statusValue = formData.get("status");
  const noteValue = formData.get("work_note");
  const resolutionImagePathValue = formData.get("resolution_image_path");
  const workLogValue = formData.get("work_log");

  if (
    typeof complaintId !== "string" ||
    !complaintId ||
    (statusValue !== "in_progress" && statusValue !== "resolved") ||
    (typeof noteValue !== "string" && noteValue !== null) ||
    (typeof resolutionImagePathValue !== "string" &&
      resolutionImagePathValue !== null) ||
    (typeof workLogValue !== "string" && workLogValue !== null)
  ) {
    return { error: "Choose whether to mark the complaint in progress or done." };
  }

  const workNote = typeof noteValue === "string" ? noteValue.trim() : "";
  const resolutionImagePath =
    typeof resolutionImagePathValue === "string"
      ? resolutionImagePathValue.trim()
      : "";
  const workLog = typeof workLogValue === "string" ? workLogValue.trim() : "";
  if (workNote.length > 2000) {
    return { error: "Work notes must be 2,000 characters or fewer." };
  }

  const actor = await getActor(["worker"]);
  if ("error" in actor) return { error: actor.error };

  const { data: assignedComplaint, error: complaintError } = await actor.supabase
    .from("complaints")
    .select("status")
    .eq("id", complaintId)
    .eq("worker_id", actor.user.id)
    .maybeSingle();

  if (complaintError) {
    console.error("Unable to verify worker complaint assignment:", complaintError.message);
    return { error: "We could not verify that complaint assignment. Please try again." };
  }

  if (!assignedComplaint) {
    return { error: "That complaint is not assigned to your account." };
  }

  if (
    assignedComplaint.status !== "pending" &&
    assignedComplaint.status !== "in_progress"
  ) {
    return { error: "This complaint can no longer be updated by a worker." };
  }

  if (
    statusValue === "in_progress" &&
    assignedComplaint.status !== "pending" &&
    assignedComplaint.status !== "in_progress"
  ) {
    return { error: "Only assigned pending or in-progress complaints can be marked in progress." };
  }

  const update: {
    status: "in_progress" | "resolved";
    resolution_notes?: string | null;
    resolution_image_path?: string | null;
  } = { status: statusValue };

  if (workNote) {
    update.resolution_notes = workNote;
  } else if (statusValue === "resolved") {
    update.resolution_notes = null;
  }

  if (statusValue === "resolved") {
    update.resolution_image_path = resolutionImagePath || null;
  }

  const { data: updatedComplaint, error: updateError } = await actor.supabase
    .from("complaints")
    .update(update)
    .eq("id", complaintId)
    .eq("worker_id", actor.user.id)
    .in("status", ["pending", "in_progress"])
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("Unable to save worker complaint update:", updateError.message);
    return { error: "The complaint was not updated. Check your account permissions and try again." };
  }

  if (!updatedComplaint) {
    return { error: "The complaint was not updated. It may have changed; refresh and try again." };
  }

  if (statusValue === "resolved" && workLog) {
    const { error: workLogError } = await actor.supabase
      .from("complaint_work_logs")
      .insert({
        complaint_id: complaintId,
        worker_id: actor.user.id,
        note: workLog,
      });

    if (workLogError) {
      console.error("Unable to save complaint work log:", workLogError.message);
      return {
        error:
          "The complaint was resolved, but the work log could not be saved.",
      };
    }
  }

  revalidateDashboardPaths();
  return {
    success:
      statusValue === "resolved"
        ? "Complaint marked as done."
        : "Complaint marked as in progress.",
  };
}

export async function assignComplaint(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const complaintId = formData.get("complaint_id");
  const workerId = formData.get("worker_id");

  if (
    typeof complaintId !== "string" ||
    !complaintId ||
    typeof workerId !== "string" ||
    !workerId
  ) {
    return { error: "Select a complaint and an active worker." };
  }

  const actor = await getActor(["admin"]);
  if ("error" in actor) return { error: actor.error };

  const { data: worker, error: workerError } = await actor.supabase
    .from("profiles")
    .select("id")
    .eq("id", workerId)
    .eq("role", "worker")
    .eq("is_active", true)
    .maybeSingle();

  if (workerError) {
    console.error("Unable to verify selected worker:", workerError.message);
    return { error: "We could not verify the selected worker. Please try again." };
  }

  if (!worker) {
    return { error: "Select an active Worker account." };
  }

  const { data: updatedComplaint, error: updateError } = await actor.supabase
    .from("complaints")
    .update({ worker_id: worker.id, status: "in_progress" })
    .eq("id", complaintId)
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("Unable to assign complaint:", updateError.message);
    return { error: "The complaint was not assigned. Check your account permissions and try again." };
  }

  if (!updatedComplaint) {
    return { error: "The complaint was not assigned. Check your account permissions and try again." };
  }

  revalidateDashboardPaths();
  return { success: "Complaint assigned to the selected worker." };
}

export async function createWorkerReport(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const issueType = formData.get("issue_type");
  const description = formData.get("description");
  const complaintIdValue = formData.get("complaint_id");

  if (
    typeof issueType !== "string" ||
    typeof description !== "string" ||
    !issueType.trim() ||
    issueType.trim().length > 80 ||
    !description.trim() ||
    description.trim().length > 2000
  ) {
    return { error: "Enter a work report type and a description (up to 2,000 characters)." };
  }

  const complaintId =
    typeof complaintIdValue === "string" && complaintIdValue.trim()
      ? complaintIdValue.trim()
      : null;

  const actor = await getActor(["worker"]);
  if ("error" in actor) return { error: actor.error };

  if (complaintId) {
    const { data: assignedComplaint, error: complaintError } = await actor.supabase
      .from("complaints")
      .select("id")
      .eq("id", complaintId)
      .eq("worker_id", actor.user.id)
      .maybeSingle();

    if (complaintError) {
      console.error("Unable to verify complaint for worker report:", complaintError.message);
      return { error: "We could not verify the selected complaint. Please try again." };
    }

    if (!assignedComplaint) {
      return { error: "You can only attach reports to complaints assigned to you." };
    }
  }

  const { error: insertError } = await actor.supabase.from("worker_reports").insert({
    worker_id: actor.user.id,
    complaint_id: complaintId,
    issue_type: issueType.trim(),
    description: description.trim(),
    status: "open",
  });

  if (insertError) {
    console.error("Unable to create worker report:", insertError.message);
    return { error: "The work report was not saved. Check your access and try again." };
  }

  revalidateDashboardPaths();
  return { success: "Work report submitted." };
}

export async function updateProfileAccess(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const profileId = formData.get("profile_id");
  const role = formData.get("role");
  const activeValue = formData.get("is_active");

  if (
    typeof profileId !== "string" ||
    !profileId ||
    typeof role !== "string" ||
    !isProfileRole(role) ||
    (activeValue !== "true" && activeValue !== "false")
  ) {
    return { error: "Choose a valid account role and status." };
  }

  const actor = await getActor(["admin"]);
  if ("error" in actor) return { error: actor.error };

  const isActive = activeValue === "true";
  if (profileId === actor.user.id && (role !== "admin" || !isActive)) {
    return { error: "You cannot remove your own active Admin access." };
  }

  const { data: targetProfile, error: targetError } = await actor.supabase
    .from("profiles")
    .select("role, requested_role, is_active")
    .eq("id", profileId)
    .maybeSingle();

  if (targetError) {
    console.error("Unable to load account before access update:", targetError.message);
  }

  if (!targetError && !targetProfile) {
    return { error: "That account could not be found." };
  }

  const removingActiveAdminAccess =
    targetProfile?.role === "admin" &&
    targetProfile.is_active &&
    (role !== "admin" || !isActive);
  const mayRemoveActiveAdminAccess = !targetProfile && (role !== "admin" || !isActive);

  if (removingActiveAdminAccess || mayRemoveActiveAdminAccess) {
    const { count, error: adminCountError } = await actor.supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .eq("is_active", true)
      .neq("id", profileId);

    if (adminCountError) {
      console.error("Unable to verify active administrators:", adminCountError.message);
      if (targetError) {
        return { error: "We could not load that account. Please try again." };
      }
      return { error: "We could not verify administrator access. Please try again." };
    }

    if (count === null || count === 0) {
      return { error: "At least one active Admin account must remain." };
    }
  }

  const profileUpdate: {
    role: ProfileRole;
    is_active: boolean;
    requested_role?: null;
  } = {
    role,
    is_active: isActive,
  };

  if (targetProfile?.requested_role === role) {
    profileUpdate.requested_role = null;
  }

  const { data: updatedProfile, error: updateError } = await actor.supabase
    .from("profiles")
    .update(profileUpdate)
    .eq("id", profileId)
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("Unable to update account access:", updateError.message);
    return { error: "The account was not updated. Check your account permissions and try again." };
  }

  if (!updatedProfile) {
    return { error: "The account was not updated. Check your account permissions and try again." };
  }

  revalidateDashboardPaths();
  revalidatePath("/dashboard/accounts");
  return { success: "Account access updated." };
}

export async function inviteAccount(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const fullName = formData.get("full_name");
  const email = formData.get("email");
  const role = formData.get("role");

  if (
    typeof fullName !== "string" ||
    !fullName.trim() ||
    fullName.trim().length > 100 ||
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof role !== "string" ||
    !isProfileRole(role)
  ) {
    return { error: "Enter a valid name, email address, and account type." };
  }

  const actor = await getActor(["admin"]);
  if ("error" in actor) return { error: actor.error };

  const adminClient = getServiceRoleClient();
  if ("error" in adminClient) return { error: adminClient.error };

  const normalizedEmail = email.trim().toLowerCase();
  const { data, error: inviteError } =
    await adminClient.supabase.auth.admin.inviteUserByEmail(normalizedEmail, {
      data: { full_name: fullName.trim() },
    });

  if (inviteError || !data.user) {
    if (inviteError) {
      console.error("Unable to invite account:", inviteError.message);
    }
    return { error: inviteError?.message ?? "The invitation could not be created." };
  }

  const { error: profileError } = await adminClient.supabase
    .from("profiles")
    .upsert(
      {
        id: data.user.id,
        full_name: fullName.trim(),
        email: normalizedEmail,
        role,
        requested_role: null,
        is_active: true,
      },
      { onConflict: "id" },
    );

  if (profileError) {
    console.error("Unable to save invited account profile:", profileError.message);
    const { error: cleanupError } =
      await adminClient.supabase.auth.admin.deleteUser(data.user.id);

    if (cleanupError) {
      console.error("Unable to roll back invited account:", cleanupError.message);
      return {
        error:
          "The invitation was sent, but its account profile could not be saved or rolled back. Check Supabase Auth and profiles before retrying.",
      };
    }

    return {
      error:
        "The invitation could not be completed because the account profile was not saved. The invited account was rolled back.",
    };
  }

  revalidateDashboardPaths();
  revalidatePath("/dashboard/accounts");
  return { success: `An invitation was sent to ${normalizedEmail}.` };
}

export async function permanentlyRemoveAccount(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const profileId = formData.get("profile_id");
  const confirmationEmail = formData.get("confirmation_email");

  if (
    typeof profileId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      profileId,
    ) ||
    typeof confirmationEmail !== "string" ||
    !confirmationEmail.trim()
  ) {
    return { error: "Enter the account email to confirm permanent removal." };
  }

  const actor = await getActor(["admin"]);
  if ("error" in actor) return { error: actor.error };

  if (profileId === actor.user.id) {
    return { error: "You cannot permanently remove your own Admin account." };
  }

  const { data: targetProfile, error: targetError } = await actor.supabase
    .from("profiles")
    .select("email, role, is_active")
    .eq("id", profileId)
    .maybeSingle();

  if (targetError) {
    console.error("Unable to load account before removal:", targetError.message);
    return { error: "We could not load that account. Please try again." };
  }
  if (!targetProfile) {
    return { error: "That account could not be found." };
  }
  if (
    !targetProfile.email ||
    confirmationEmail.trim().toLowerCase() !== targetProfile.email.toLowerCase()
  ) {
    return { error: "The confirmation email does not match this account." };
  }

  if (targetProfile.role === "admin" && targetProfile.is_active) {
    const { count, error: adminCountError } = await actor.supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .eq("is_active", true)
      .neq("id", profileId);

    if (adminCountError) {
      console.error("Unable to verify active administrators:", adminCountError.message);
      return { error: "We could not verify administrator access. Please try again." };
    }
    if (count === null || count === 0) {
      return { error: "At least one other active Admin account must remain." };
    }
  }

  const { count: complaintCount, error: complaintError } = await actor.supabase
    .from("complaints")
    .select("id", { count: "exact", head: true })
    .or(`user_id.eq.${profileId},worker_id.eq.${profileId}`);

  if (complaintError) {
    console.error("Unable to check account complaint history:", complaintError.message);
    return { error: "We could not check this account's complaint history. Please try again." };
  }

  const { count: reportCount, error: reportError } = await actor.supabase
    .from("worker_reports")
    .select("id", { count: "exact", head: true })
    .eq("worker_id", profileId);

  if (reportError) {
    console.error("Unable to check account work-report history:", reportError.message);
    return { error: "We could not check this account's work-report history. Please try again." };
  }

  if ((complaintCount ?? 0) > 0 || (reportCount ?? 0) > 0) {
    return {
      error:
        "This account is linked to complaint or work-report history and cannot be permanently removed. Deactivate it instead to preserve records.",
    };
  }

  const adminClient = getServiceRoleClient();
  if ("error" in adminClient) return { error: adminClient.error };

  const { error: deleteAuthError } =
    await adminClient.supabase.auth.admin.deleteUser(profileId);
  if (deleteAuthError) {
    console.error("Unable to permanently remove account:", deleteAuthError.message);
    return {
      error:
        "The account could not be permanently removed. It may have linked records that prevent deletion; deactivate it instead.",
    };
  }

  const { error: deleteProfileError } = await adminClient.supabase
    .from("profiles")
    .delete()
    .eq("id", profileId);

  if (deleteProfileError) {
    console.error("Unable to remove account profile after Auth deletion:", deleteProfileError.message);
    return {
      error:
        "The sign-in account was removed, but its profile could not be deleted. Contact support to complete cleanup.",
    };
  }

  revalidateDashboardPaths();
  revalidatePath("/dashboard/accounts");
  return { success: "The account was permanently removed." };
}

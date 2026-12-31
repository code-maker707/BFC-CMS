"use server";

import { revalidatePath } from "next/cache";
import { createActionClient } from "@/lib/supabase/actions";
import type { ComplaintPriority } from "@/lib/supabase/database.types";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export type ComplaintActionState = {
  error?: string;
  errorCode?: string;
  success?: boolean;
};

function revalidateDashboardPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/admin");
  revalidatePath("/user");
  revalidatePath("/worker");
}

const priorities: ComplaintPriority[] = ["low", "medium", "high"];
const allowedAttachmentTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);
const maximumAttachmentSize = 10 * 1024 * 1024;

function isComplaintPriority(value: string): value is ComplaintPriority {
  return priorities.some((priority) => priority === value);
}

export async function createComplaint(
  _previousState: ComplaintActionState,
  formData: FormData,
): Promise<ComplaintActionState> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured for this environment." };
  }

  const title = formData.get("title");
  const category = formData.get("category");
  const priority = formData.get("priority");
  const description = formData.get("description");
  const evidence = formData.get("evidence");

  if (
    typeof title !== "string" ||
    typeof category !== "string" ||
    typeof priority !== "string" ||
    typeof description !== "string" ||
    !title.trim() ||
    !category.trim() ||
    !description.trim() ||
    title.trim().length > 120 ||
    category.trim().length > 80 ||
    description.trim().length > 2000 ||
    !isComplaintPriority(priority)
  ) {
    return { error: "Enter a subject, category, priority, and issue description." };
  }

  const attachment =
    evidence instanceof File && evidence.size > 0 ? evidence : undefined;

  if (attachment && attachment.size > maximumAttachmentSize) {
    return { error: "Attachments must be 10 MB or smaller." };
  }

  if (attachment && !allowedAttachmentTypes.has(attachment.type)) {
    return { error: "Attach an image (JPEG, PNG, WebP, GIF) or a PDF." };
  }

  const supabase = await createActionClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Your session has expired. Sign in again to submit a complaint." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Unable to verify complaint submitter profile:", profileError.message);
    return { error: "We could not verify your account. Please try again." };
  }

  if (profile && !profile.is_active) {

    return { error: "This account is not allowed to submit complaints." };
  }

  let attachmentPath: string | null = null;
  if (attachment) {
    const safeFileName =
      attachment.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "evidence";
    attachmentPath = `${user.id}/${crypto.randomUUID()}-${safeFileName}`;

    const { error: uploadError } = await supabase.storage
      .from("complaint-attachments")
      .upload(attachmentPath, attachment, {
        contentType: attachment.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Unable to upload complaint evidence:", uploadError.message);
      return {
        error: "We could not upload the attachment. Check Storage access and try again.",
      };
    }
  }

  const { error: insertError } = await supabase.from("complaints").insert({
    user_id: user.id,
    title: title.trim(),
    category: category.trim(),
    priority,
    description: description.trim(),
    attachment_path: attachmentPath,
  });

  if (insertError) {
    console.error("Unable to create complaint:", insertError.message);

    if (attachmentPath) {
      const { error: cleanupError } = await supabase.storage
        .from("complaint-attachments")
        .remove([attachmentPath]);

      if (cleanupError) {
        console.error("Unable to remove unused complaint evidence:", cleanupError.message);
        return {
          error:
            "The complaint was not saved and its uploaded attachment could not be removed. Contact support.",
        };
      }
    }

    return {
      error: "We could not save your complaint. Check your access and try again.",
    };
  }

  revalidateDashboardPaths();
  return { success: true };
}

export async function createComplaintComment(
  _previousState: ComplaintActionState,
  formData: FormData,
): Promise<ComplaintActionState> {
  const complaintId = formData.get("complaint_id");
  const messageValue = formData.get("message");
  const internalValue = formData.get("internal");

  if (
    typeof complaintId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      complaintId,
    ) ||
    typeof messageValue !== "string" ||
    !messageValue.trim() ||
    messageValue.trim().length > 2000
  ) {
    return { error: "Enter a comment of up to 2,000 characters." };
  }

  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured for this environment." };
  }

  const supabase = await createActionClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Your session has expired. Sign in again to comment." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Unable to verify comment author profile:", profileError.message);
    return { error: "We could not verify your account. Please try again." };
  }
  if (!profile || !profile.is_active) {
    return { error: "Your account is not allowed to comment." };
  }

  const { data: complaint, error: complaintError } = await supabase
    .from("complaints")
    .select("user_id, worker_id")
    .eq("id", complaintId)
    .maybeSingle();

  if (complaintError) {
    console.error("Unable to verify complaint before commenting:", complaintError.message);
    return { error: "We could not verify this complaint. Please try again." };
  }
  if (!complaint) {
    return { error: "This complaint is not available to your account." };
  }

 if (!profile.is_active) {
  return { error: "Your account is not allowed to comment on this complaint." };
}


  const internal = internalValue === "true";
  if (internal && profile.role === "user") {
    return { error: "Only Admin and Worker accounts can add internal notes." };
  }

  const { data: insertedComment, error: insertError } = await supabase
    .from("complaint_comments")
    .insert({
      complaint_id: complaintId,
      author_id: user.id,
      author_name: profile.full_name,
      author_role: profile.role,
      message: messageValue.trim(),
      internal,
    })
    .select("id")
    .maybeSingle();

  if (insertError) {
    console.error("Unable to save complaint comment:", {
      code: insertError.code,
      message: insertError.message,
    });
    return {
      error:
        insertError.code === "PGRST205"
          ? "The complaint_comments database migration has not been applied or PostgREST has not reloaded its schema cache. Apply supabase/migrations/20261201000000_complaint_comments.sql in the Supabase SQL Editor."
          : insertError.message,
      errorCode: insertError.code,
    };
  }
  if (!insertedComment) {
    return { error: "The comment was not saved. Please try again." };
  }

  revalidateDashboardPaths();
  return { success: true };
}

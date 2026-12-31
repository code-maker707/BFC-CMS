import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DashboardShell } from "@/app/dashboard/DashboardShell";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type {
  Complaint as DbComplaint,
  ComplaintWorkLog as DbComplaintWorkLog,
  Profile,
  ProfileRole,
} from "@/lib/supabase/database.types";
import type {
  Complaint,
  ComplaintComment,
  ComplaintStatus,
  ComplaintWorkLog,
  Role,
} from "@/app/dashboard/types";

export const instant = false;

function isProfileRole(role: string): role is ProfileRole {
  return role === "user" || role === "worker" || role === "admin";
}

function DashboardFallback() {
  return (
    <div className="dashboard-surface min-h-screen px-6 py-10">
      <div className="mx-auto max-w-7xl animate-pulse space-y-4">
        <div className="h-16 rounded-2xl bg-white/80" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0,1,2,3].map((i) => <div key={i} className="h-28 rounded-2xl bg-white/80" />)}
        </div>
        <div className="h-80 rounded-2xl bg-white/80" />
      </div>
    </div>
  );
}

function mapStatus(status: string): ComplaintStatus {
  if (status === "pending" || status === "in_progress" || status === "resolved" || status === "closed") return status;
  if (status === "blocked" || status === "escalated") return "blocked";
  return "pending";
}

function mapComplaint(
  row: DbComplaint,
  profileMap: Map<string, Profile>,
  comments: ComplaintComment[],
  workLogs: ComplaintWorkLog[],
): Complaint {
  const submitter = profileMap.get(row.user_id);
  const worker = row.worker_id ? profileMap.get(row.worker_id) : null;
  return {
    id: row.id,
    ticketNumber: row.ticket_number,
    title: row.title,
    category: row.category,
    priority: row.priority,
    status: mapStatus(row.status),
    description: row.description,
    submittedBy: submitter?.full_name ?? "Resident",
    submittedById: row.user_id,
    submittedByEmail: submitter?.email ?? null,
    assignedTo: worker?.full_name ?? null,
    assignedToId: row.worker_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    attachmentName: row.attachment_path
      ? row.attachment_path.split("/").pop() ?? "attachment"
      : null,
    attachmentPath: row.attachment_path,
    resolutionNotes: row.resolution_notes,
    resolutionImagePath: row.resolution_image_path,
    rating: row.rating,
    feedback: row.feedback,
    comments,
    workLogs,
    auditTrail: [
      {
        id: `${row.id}-created`,
        complaintId: row.id,
        actorName: submitter?.full_name ?? "Resident",
        actorRole: "user",
        action: "Complaint submitted",
        createdAt: row.created_at,
      },
    ],
  };
}

export default function DashboardPage({
  expectedRole,
}: {
  expectedRole?: Role;
}) {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardContent expectedRole={expectedRole} />
    </Suspense>
  );
}

async function DashboardContent({
  expectedRole,
}: {
  expectedRole?: Role;
}) {
  await connection();

  if (!isSupabaseConfigured()) {
    // Demo mode: render the full interactive dashboard with mock data.
    return <DashboardShell initialRole={expectedRole ?? "admin"} />;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError && userError.message !== "Auth session missing!") {
    throw new Error(`Unable to verify the Supabase user: ${userError.message}`);
  }

  if (!user) {
    redirect("/login");
  }

  const { data: storedProfile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(`Unable to load the signed-in profile: ${profileError.message}`);
  }

  const metadataName = user.user_metadata?.full_name;
  const fallbackName =
    typeof metadataName === "string" && metadataName.trim()
      ? metadataName.trim()
      : user.email?.split("@")[0] ?? "Resident";
  const profile: Profile = storedProfile ?? {
    id: user.id,
    full_name: fallbackName,
    email: user.email ?? "",
    role: "user",
    requested_role: null,
    is_active: true,
    created_at: user.created_at,
    updated_at: user.updated_at ?? user.created_at,
  };

  if (!profile.is_active) {
    return <DashboardShell initialRole={expectedRole ?? "user"} initialUser={{ id: profile.id, fullName: profile.full_name, email: profile.email, role: expectedRole ?? "user" }} initialComplaints={[]} />;
  }

  if (!isProfileRole(profile.role)) {
    throw new Error(`Unsupported profile role: ${profile.role}`);
  }

  const role: Role = profile.role;
  if (expectedRole && expectedRole !== role) {
    redirect(`/${role}`);
  }
  if (!expectedRole) {
    redirect(`/${role}`);
  }
  const complaintPageSize = 1000;
  const [{ complaintRows }, { data: profileRows }] = await Promise.all([
    (async () => {
      const complaintRows: DbComplaint[] = [];
      for (let offset = 0; ; offset += complaintPageSize) {
        const { data: page, error } = await supabase
          .from("complaints")
          .select("*")
          .order("created_at", { ascending: false })
          .range(offset, offset + complaintPageSize - 1);

        if (error) {
          throw new Error(`Unable to load complaints: ${error.message}`);
        }

        const pageRows = page ?? [];
        complaintRows.push(...pageRows);
        if (pageRows.length < complaintPageSize) break;
      }
      return { complaintRows };
    })(),
       supabase.from("profiles").select("*").limit(200),
  ]);

  const profileMap = new Map<string, Profile>();
  (profileRows ?? []).forEach((p) => profileMap.set(p.id, p));
  profileMap.set(profile.id, profile);

  // Ensure worker/submitter names resolve for visible complaints
  const missingIds = Array.from(new Set((complaintRows ?? []).flatMap((c) => [c.user_id, c.worker_id].filter(Boolean) as string[]))).filter((id) => !profileMap.has(id));
  if (missingIds.length > 0) {
    const { data: extraProfiles } = await supabase.from("profiles").select("*").in("id", missingIds);
    (extraProfiles ?? []).forEach((p) => profileMap.set(p.id, p));
  }

  const commentsByComplaint = new Map<string, ComplaintComment[]>();
  const workLogsByComplaint = new Map<string, ComplaintWorkLog[]>();
  let commentsErrorDetails:
    | { message: string; code: string; supabaseUrl?: string }
    | undefined;
  const complaintIds = complaintRows.map((row) => row.id);
  if (complaintIds.length > 0) {
    const { data: commentRows, error: commentsError } = await supabase
      .from("complaint_comments")
      .select("*")
      .in("complaint_id", complaintIds)
      .order("created_at", { ascending: true });

    if (commentsError) {
      console.error("Unable to load complaint comments:", {
        code: commentsError.code,
        message: commentsError.message,
      });
      commentsErrorDetails = {
        message:
          commentsError.code === "PGRST205"
            ? "The complaint_comments database migration has not been applied or PostgREST has not reloaded its schema cache. Apply supabase/migrations/20261201000000_complaint_comments.sql in the Supabase SQL Editor."
            : commentsError.message,
        code: commentsError.code,
        supabaseUrl:
          commentsError.code === "PGRST205"
            ? process.env.NEXT_PUBLIC_SUPABASE_URL
            : undefined,
      };
    }

    (commentRows ?? []).forEach((row) => {
      const comments = commentsByComplaint.get(row.complaint_id) ?? [];
      comments.push({
        id: row.id,
        complaintId: row.complaint_id,
        authorId: row.author_id,
        authorName: row.author_name,
        authorRole: row.author_role,
        message: row.message,
        createdAt: row.created_at,
        internal: row.internal,
      });
      commentsByComplaint.set(row.complaint_id, comments);
    });
  }

  if (complaintIds.length > 0) {
    const { data: workLogRows, error: workLogError } = await supabase
      .from("complaint_work_logs")
      .select("*")
      .in("complaint_id", complaintIds)
      .order("created_at", { ascending: true });

    if (workLogError) {
      console.error("Unable to load complaint work logs:", {
        code: workLogError.code,
        message: workLogError.message,
      });
    }

    (workLogRows ?? []).forEach((row: DbComplaintWorkLog) => {
      const workLogs = workLogsByComplaint.get(row.complaint_id) ?? [];
      workLogs.push({
        id: row.id,
        complaintId: row.complaint_id,
        workerId: row.worker_id,
        note: row.note,
        createdAt: row.created_at,
      });
      workLogsByComplaint.set(row.complaint_id, workLogs);
    });
  }

  const mapped = complaintRows.map((row) =>
    mapComplaint(
      row,
      profileMap,
      commentsByComplaint.get(row.id) ?? [],
      workLogsByComplaint.get(row.id) ?? [],
    ),
  );
  const dashboardDataKey = `${profile.id}:${role}:${mapped
    .map((complaint) => `${complaint.id}:${complaint.updatedAt}`)
    .join("|")}`;

  return (
    <DashboardShell
      key={dashboardDataKey}
      initialRole={role}
      initialUser={{ id: profile.id, fullName: profile.full_name, email: profile.email, role }}
      initialComplaints={mapped}
      commentsError={commentsErrorDetails}
    />
  );
}

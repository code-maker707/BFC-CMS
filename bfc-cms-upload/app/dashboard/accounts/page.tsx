import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AccountManagement } from "@/app/dashboard/accounts/AccountManagement";
import { SupabaseConfigMissing } from "@/app/supabase-config-missing";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

function AccountManagementFallback() {
  return (
    <main className="dashboard-surface min-h-screen px-4 py-6 text-slate-900 sm:px-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="rounded-[1.5rem] bg-slate-950 px-6 py-7 text-white shadow-xl sm:px-8">
          <div className="h-4 w-36 animate-pulse rounded bg-white/15" />
          <div className="mt-7 h-3 w-28 animate-pulse rounded bg-indigo-300/30" />
          <div className="mt-3 h-9 w-72 max-w-full animate-pulse rounded bg-white/15" />
          <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-white/10" />
        </header>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" key={item} />
          ))}
        </div>
        <div className="h-48 animate-pulse rounded-[1.25rem] border border-slate-200 bg-white" />
        <div className="h-80 animate-pulse rounded-[1.25rem] border border-slate-200 bg-white" />
      </div>
    </main>
  );
}

export default function AccountManagementPage() {
  return (
    <Suspense fallback={<AccountManagementFallback />}>
      <AccountManagementContent />
    </Suspense>
  );
}

async function AccountManagementContent() {
  await connection();

  if (!isSupabaseConfigured()) {
    return <SupabaseConfigMissing />;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError && authError.message !== "Auth session missing!") {
    throw new Error(`Unable to verify the current user: ${authError.message}`);
  }
  if (!user) redirect("/login");

  const { data: actorProfile, error: actorProfileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (actorProfileError) {
    throw new Error(`Unable to verify account-management access: ${actorProfileError.message}`);
  }
  if (!actorProfile?.is_active || actorProfile.role !== "admin") {
    redirect("/dashboard");
  }

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1000);

  if (profilesError) {
    throw new Error(`Unable to load accounts: ${profilesError.message}`);
  }

  return (
    <AccountManagement
      currentUserId={user.id}
      profiles={profiles ?? []}
      serviceRoleConfigured={Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)}
    />
  );
}

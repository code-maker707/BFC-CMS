import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthGate } from "@/app/login/auth-gate";
import { DemoAuthGate } from "@/app/login/demo-auth-gate";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

function AuthFallback() {
  return (
    <div className="min-h-screen bg-[#070B18] grid place-items-center">
      <div className="h-10 w-10 rounded-full border-2 border-indigo-400/40 border-t-indigo-400 animate-spin" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthFallback />}>
      <LoginContent />
    </Suspense>
  );
}

async function LoginContent() {
  if (!isSupabaseConfigured()) {
    return <DemoAuthGate initialMode="login" />;
  }

  await connection();

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error && error.message !== "Auth session missing!") {
    throw new Error(`Unable to check the current Supabase user: ${error.message}`);
  }

  if (data.user) {
    redirect("/dashboard");
  }

  return <AuthGate initialMode="login" />;
}

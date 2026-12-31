import { Suspense } from "react";
import { AuthGate } from "@/app/login/auth-gate";
import { DemoAuthGate } from "@/app/login/demo-auth-gate";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const instant = false;

function AuthFallback() {
  return (
    <div className="min-h-screen bg-[#070B18] grid place-items-center">
      <div className="h-10 w-10 rounded-full border-2 border-indigo-400/40 border-t-indigo-400 animate-spin" />
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<AuthFallback />}>
      <SignUpContent />
    </Suspense>
  );
}

function SignUpContent() {
  if (!isSupabaseConfigured()) {
    return <DemoAuthGate initialMode="signup" />;
  }

  return <AuthGate initialMode="signup" />;
}

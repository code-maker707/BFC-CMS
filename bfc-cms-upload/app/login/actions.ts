"use server";

import { redirect } from "next/navigation";
import { createActionClient } from "@/lib/supabase/actions";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export type AuthActionState = {
  error?: string;
  success?: string;
};

export async function signOut() {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createActionClient();
  await supabase.auth.signOut();
  redirect("/login");
}

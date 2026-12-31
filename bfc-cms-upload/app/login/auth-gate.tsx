"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
  UserRound,
  Wrench,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/app/dashboard/utils";
import type { Role } from "@/app/dashboard/types";

type Mode = "login" | "signup";
type Toast = { id: number; type: "error" | "success"; message: string };

const ROLE_OPTIONS: Array<{
  value: Extract<Role, "user" | "worker">;
  label: string;
  description: string;
  icon: typeof UserRound;
}> = [
  {
    value: "user",
    label: "User (Complainant)",
    description: "Submit and track your own complaints.",
    icon: UserRound,
  },
  {
    value: "worker",
    label: "Worker (Field/Support Staff)",
    description: "Request Worker access to manage assigned tasks and report blockers.",
    icon: Wrench,
  },
];

function isRole(value: unknown): value is Role {
  return value === "admin" || value === "worker" || value === "user";
}

export function AuthGate({ initialMode = "login" }: { initialMode?: Mode }) {
  const router = useRouter();
  const supabase = createClient();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [hasExistingSession, setHasExistingSession] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const routedRef = useRef(false);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const [fullName, setFullName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupRole, setSignupRole] = useState<Extract<Role, "user" | "worker">>("user");
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);

  const pushToast = useCallback((type: Toast["type"], message: string) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const routeByRole = useCallback(
    async (userId: string) => {
      if (routedRef.current) return;
      const { data: existingProfile, error } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", userId)
        .maybeSingle();

      if (error) {
        console.error("Unable to fetch profile role:", error.message);
        pushToast("error", "Unable to load your profile. Please try again.");
        return;
      }

      let profile = existingProfile;
      if (!profile) {
        const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
        if (authError || !authUser || authUser.id !== userId) {
          console.error("Unable to load new account details:", authError?.message ?? "Authenticated user mismatch.");
          pushToast("error", "Unable to finish setting up your account. Please sign in again.");
          return;
        }

        const metadataRole = authUser.user_metadata?.requested_role ?? authUser.user_metadata?.role;
        const requestedRole = metadataRole === "worker" || metadataRole === "admin" ? metadataRole : null;
        const email = authUser.email;
        if (!email) {
          pushToast("error", "Your account has no email address. Contact support.");
          return;
        }

        const metadataName = authUser.user_metadata?.full_name;
        const fullName =
          typeof metadataName === "string" && metadataName.trim()
            ? metadataName.trim()
            : email.split("@")[0] || "Resident";
        const { error: insertError } = await supabase.from("profiles").insert({
          id: authUser.id,
          email,
          full_name: fullName,
          role: "user",
          requested_role: requestedRole,
          is_active: true,
        });

        if (insertError && insertError.code !== "23505") {
          console.error("Unable to create profile after sign-in:", insertError.message);
          pushToast("error", "Your account was created, but its profile could not be saved. Check profile permissions or contact support.");
          return;
        }

        const { data: createdProfile, error: profileError } = await supabase
          .from("profiles")
          .select("role, is_active")
          .eq("id", userId)
          .maybeSingle();

        if (profileError) {
          console.error("Unable to fetch profile after account setup:", profileError.message);
          pushToast("error", "Unable to load your account profile. Please try again.");
          return;
        }
        profile = createdProfile;
      }

      const role = profile?.role;
      if (!isRole(role)) {
        pushToast("error", "Your account profile is missing or has an invalid role. Contact an administrator.");
        return;
      }

      if (profile?.is_active === false) {
        pushToast("error", "Your account is inactive. Contact an administrator.");
        await supabase.auth.signOut();
        return;
      }

      routedRef.current = true;
      // Role is enforced server-side on /dashboard; redirect all roles there.
      router.replace(`/${role}`);
      router.refresh();
    },
    [pushToast, router, supabase],
  );

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!mounted) return;
      if (session?.user) {
        if (initialMode === "signup") {
          setHasExistingSession(true);
        } else {
          await routeByRole(session.user.id);
        }
      }
      if (mounted) setCheckingSession(false);
    };

    void init();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (
        (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") &&
        session?.user &&
        (initialMode !== "signup" || event === "SIGNED_IN")
      ) {
        const userId = session.user.id;
        window.setTimeout(() => {
          if (mounted) void routeByRole(userId);
        }, 0);
      }
      if (event === "SIGNED_OUT") {
        routedRef.current = false;
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [initialMode, routeByRole, supabase]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    routedRef.current = false;

    const { data, error } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    });

    if (error) {
      const msg = error.message?.toLowerCase().includes("invalid login credentials")
        ? "Incorrect email or password."
        : error.message || "Unable to sign in.";
      pushToast("error", msg);
      setLoading(false);
      return;
    }

    if (data.user) {
      await routeByRole(data.user.id);
    }
    setLoading(false);
  };

  const handlePasswordReset = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!resetEmail.trim() || resetLoading) return;
    setResetLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(
      resetEmail.trim(),
      {
        redirectTo: `${window.location.origin}/login`,
      },
    );
    setResetLoading(false);
    if (error) {
      pushToast("error", error.message || "Unable to send reset instructions.");
      return;
    }
    setResetSent(true);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (signupPassword.length < 8) {
      pushToast("error", "Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    routedRef.current = false;

    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.error("Unable to check the current session before sign-up:", sessionError.message);
      pushToast("error", "Unable to check the current account. Please try again.");
      setLoading(false);
      return;
    }

    if (session) {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        pushToast("error", `Unable to switch accounts before sign-up: ${signOutError.message}`);
        setLoading(false);
        return;
      }
      setHasExistingSession(false);
    }

    const trimmedName = fullName.trim();
    const trimmedEmail = signupEmail.trim();

    const { data, error } = await supabase.auth.signUp({
      email: trimmedEmail,
      password: signupPassword,
      options: {
        data: {
          full_name: trimmedName,
          role: signupRole,
          requested_role: signupRole === "worker" ? "worker" : null,
        },
      },
    });

    if (error) {
      pushToast("error", error.message || "Unable to create account.");
      setLoading(false);
      return;
    }

    const user = data.user;
    if (!user) {
      pushToast("error", "Account creation did not return a user. Please try again.");
      setLoading(false);
      return;
    }

    if (data.session) {
      pushToast("success", "Account created. Redirecting to your dashboard...");
      await routeByRole(user.id);
      setLoading(false);
      return;
    }

    setVerificationEmail(trimmedEmail);
    setLoginEmail(trimmedEmail);
    setLoginPassword("");
    setLoading(false);
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#070B18] text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.22),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(139,92,246,0.18),_transparent_50%),radial-gradient(ellipse_at_bottom_left,_rgba(14,165,233,0.12),_transparent_45%)]" />
      <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-80 w-80 rounded-full bg-violet-500/15 blur-3xl" />

      {/* Toasts */}
      <div className="fixed right-4 top-4 z-50 flex w-[min(92vw,380px)] flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              className={cn(
                "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-xl",
                t.type === "error"
                  ? "border-rose-400/30 bg-rose-950/70 text-rose-100"
                  : "border-emerald-400/30 bg-emerald-950/70 text-emerald-100",
              )}
            >
              {t.type === "error" ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />}
              <p className="flex-1">{t.message}</p>
              <button onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))} className="text-current/70 hover:text-current">×</button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-8 px-4 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(380px,0.75fr)]">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="w-full max-w-md justify-self-center"
        >
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 shadow-lg shadow-indigo-500/30">
              <ShieldCheck className="h-7 w-7 text-white" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-indigo-300">Midnight Aurora</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">BFC-NOOBS</h1>
            <p className="mt-1 text-sm text-slate-400">Complaint Management Portal</p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-6 shadow-2xl shadow-indigo-950/40 backdrop-blur-xl sm:p-8">
            <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-white/5 p-1">
              {(["login", "signup"] as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m);
                    setVerificationEmail(null);
                  }}
                  className={cn(
                    "relative rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors",
                    mode === m ? "text-white" : "text-slate-400 hover:text-slate-200",
                  )}
                >
                  {mode === m && (
                    <motion.div
                      layoutId="auth-mode-pill"
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-violet-500"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
                  <span className="relative">{m === "login" ? "Sign In" : "Create Account"}</span>
                </button>
              ))}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {verificationEmail ? (
                <motion.div
                  key="verification"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-6 text-center"
                >
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-300" />
                  <h2 className="mt-4 text-xl font-bold text-white">Check your inbox</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    A verification link was sent to{" "}
                    <strong className="text-white">{verificationEmail}</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setVerificationEmail(null);
                      setMode("login");
                    }}
                    className="mt-5 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Back to sign in
                  </button>
                </motion.div>
              ) : mode === "login" ? (
                <motion.form
                  key="login"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ duration: 0.22 }}
                  onSubmit={handleLogin}
                  className="space-y-4"
                >
                  <div>
                    <h2 className="text-xl font-semibold text-white">Welcome back</h2>
                    <p className="mt-1 text-sm text-slate-400">Sign in to access your dashboard.</p>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-300">Email</span>
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-indigo-400/60 focus:ring-4 focus:ring-indigo-500/15"
                      placeholder="you@example.com"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-300">Password</span>
                    <div className="relative">
                      <input
                        type={showLoginPassword ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 pr-12 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-indigo-400/60 focus:ring-4 focus:ring-indigo-500/15"
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        aria-label={
                          showLoginPassword ? "Hide password" : "Show password"
                        }
                        onClick={() =>
                          setShowLoginPassword((current) => !current)
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                      >
                        {showLoginPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(loginEmail);
                      setResetSent(false);
                      setForgotOpen(true);
                    }}
                    className="text-xs font-semibold text-indigo-300"
                  >
                    Forgot password?
                  </button>

                  <button
                    type="submit"
                    disabled={loading || checkingSession}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                    {loading ? "Signing in..." : "Sign In"}
                  </button>
                </motion.form>
              ) : (
                <motion.form
                  key="signup"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.22 }}
                  onSubmit={handleSignup}
                  className="space-y-4"
                >
                  <div>
                    <h2 className="text-xl font-semibold text-white">Create your account</h2>
                    <p className="mt-1 text-sm text-slate-400">Register to submit or manage complaints.</p>
                    {hasExistingSession && (
                      <p className="mt-3 rounded-xl border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-xs leading-relaxed text-amber-100">
                        You&apos;re signed in to another account. Creating this account will sign out of it first.
                      </p>
                    )}
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-300">Full Name</span>
                    <input
                      type="text"
                      autoComplete="name"
                      required
                      maxLength={100}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-indigo-400/60 focus:ring-4 focus:ring-indigo-500/15"
                      placeholder="Your full name"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-300">Email</span>
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-indigo-400/60 focus:ring-4 focus:ring-indigo-500/15"
                      placeholder="you@example.com"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-300">Password</span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-indigo-400/60 focus:ring-4 focus:ring-indigo-500/15"
                      placeholder="At least 8 characters"
                    />
                  </label>

                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium text-slate-300">Account Role</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {ROLE_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const selected = signupRole === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setSignupRole(opt.value)}
                            className={cn(
                              "relative rounded-xl border p-3 text-left transition",
                              selected
                                ? "border-indigo-400/60 bg-indigo-500/15 ring-1 ring-indigo-400/40"
                                : "border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]",
                            )}
                          >
                            <div className="flex items-center gap-2">
                              <span className={cn("grid h-8 w-8 place-items-center rounded-lg", selected ? "bg-gradient-to-br from-indigo-500 to-violet-500 text-white" : "bg-white/10 text-slate-300")}>
                                <Icon className="h-4 w-4" />
                              </span>
                              <span className="text-sm font-semibold text-white">{opt.label}</span>
                            </div>
                            <p className="mt-2 text-xs leading-relaxed text-slate-400">{opt.description}</p>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-slate-500">New accounts start with User access. Worker access requires Admin approval.</p>
                  </fieldset>

                  <button
                    type="submit"
                    disabled={loading || checkingSession}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                    {loading ? "Creating account..." : "Create Account"}
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            Protected by Supabase Auth. Role access is enforced by profile routing.
          </p>
        </motion.div>
        <motion.aside
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="relative hidden min-h-[620px] overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-600 via-violet-600 to-slate-950 p-10 text-white shadow-2xl lg:flex lg:flex-col lg:justify-between"
        >
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-indigo-100">
              Unified service operations
            </p>
            <h2 className="mt-5 max-w-lg text-5xl font-bold leading-tight">
              Every complaint, one clear path to resolution.
            </h2>
          </div>
          <div className="relative grid gap-3">
            {[
              "Role-aware workspaces",
              "Live status and comment threads",
              "Admin escalation controls",
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.08] p-4 backdrop-blur"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                <span className="text-sm font-medium text-indigo-50">{item}</span>
              </div>
            ))}
          </div>
        </motion.aside>
      </div>

      <AnimatePresence>
        {forgotOpen && (
          <div className="fixed inset-0 z-[70] grid place-items-center p-4">
            <motion.button
              type="button"
              aria-label="Close password reset"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setForgotOpen(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#111827] p-6 text-white shadow-2xl"
            >
              <div className="flex items-start justify-between">
                <div>
                  <KeyRound className="h-5 w-5 text-indigo-300" />
                  <h2 className="mt-3 text-xl font-bold">Reset password</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {resetSent ? (
                <div className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-100">
                  <Mail className="mb-2 h-5 w-5" />
                  Password reset instructions were sent to {resetEmail}.
                </div>
              ) : (
                <form
                  onSubmit={handlePasswordReset}
                  className="mt-5 space-y-3"
                >
                  <label className="block text-sm font-medium text-slate-300">
                    Email
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(event) => setResetEmail(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {resetLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Mail className="h-4 w-4" />
                    )}
                    {resetLoading ? "Sending..." : "Send reset link"}
                  </button>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  ShieldCheck,
  UserPlus,
  UserRound,
  Wrench,
  X,
} from "lucide-react";
import { createDemoSession, getDemoRoute } from "@/lib/services/mock-service";
import type { UserRole } from "@/lib/services/types";

type Mode = "login" | "signup";

const DEMO_ROLES: Array<{
  role: UserRole;
  label: string;
  description: string;
}> = [
  { role: "admin", label: "Demo Admin", description: "System oversight" },
  { role: "user", label: "Demo User", description: "Submit & track" },
  { role: "worker", label: "Demo Worker", description: "Resolve assigned work" },
];

export function DemoAuthGate({
  initialMode = "login",
}: {
  initialMode?: Mode;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [signupRole, setSignupRole] = useState<"user" | "worker">("user");
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const demoLogin = (role: UserRole) => {
    const session = createDemoSession(role);
    window.sessionStorage.setItem("demo-session", JSON.stringify(session));
    router.replace(getDemoRoute(role));
    router.refresh();
  };

  const handleLogin = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    demoLogin("user");
  };

  const handleSignup = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!fullName.trim()) {
      setError("Enter your full name.");
      return;
    }
    if (!email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setVerificationEmail(email.trim());
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.82fr)]">
        <main className="flex items-center justify-center px-5 py-10 sm:px-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md"
          >
            <div className="mb-8 flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/25">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold">BFC-NOOBS</p>
                <p className="text-xs text-slate-500">Complaint Management Portal</p>
              </div>
            </div>

            <div className="mb-7 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              {(["login", "signup"] as Mode[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setMode(item);
                    setError(null);
                    setVerificationEmail(null);
                  }}
                  className={`relative rounded-lg px-4 py-2.5 text-sm font-semibold ${
                    mode === item ? "text-white" : "text-slate-500"
                  }`}
                >
                  {mode === item && (
                    <motion.span
                      layoutId="demo-auth-pill"
                      className="absolute inset-0 rounded-lg bg-indigo-600"
                    />
                  )}
                  <span className="relative">
                    {item === "login" ? "Sign In" : "Create Account"}
                  </span>
                </button>
              ))}
            </div>

            <AnimatePresence mode="wait">
              {verificationEmail ? (
                <motion.div
                  key="verification"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center"
                >
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                  <h1 className="mt-4 text-2xl font-bold">Check your inbox</h1>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    We sent a verification link to{" "}
                    <strong className="text-slate-900">{verificationEmail}</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setVerificationEmail(null);
                    }}
                    className="mt-5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Back to sign in
                  </button>
                </motion.div>
              ) : mode === "login" ? (
                <motion.form
                  key="login"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  onSubmit={handleLogin}
                  className="space-y-4"
                >
                  <div>
                    <h1 className="text-3xl font-bold tracking-tight">Welcome back</h1>
                    <p className="mt-2 text-sm text-slate-500">
                      Sign in to manage complaints.
                    </p>
                  </div>
                  <label className="block text-sm font-semibold text-slate-700">
                    Email
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10"
                      placeholder="you@example.com"
                    />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    Password
                    <div className="relative mt-1.5">
                      <input
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 pr-12 text-sm outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10"
                        placeholder="At least 8 characters"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((current) => !current)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                      >
                        {showPassword ? (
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
                      setResetEmail(email);
                      setResetSent(false);
                      setForgotOpen(true);
                    }}
                    className="text-xs font-semibold text-indigo-600"
                  >
                    Forgot password?
                  </button>
                  {error && (
                    <p role="alert" className="flex items-center gap-2 text-xs font-medium text-rose-700">
                      <AlertCircle className="h-4 w-4" />
                      {error}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    Sign In <ArrowRight className="h-4 w-4" />
                  </button>
                  <div className="relative py-2 text-center">
                    <span className="absolute inset-x-0 top-1/2 h-px bg-slate-200" />
                    <span className="relative bg-[#F8FAFC] px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                      Instant preview
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {DEMO_ROLES.map((item) => (
                      <button
                        key={item.role}
                        type="button"
                        onClick={() => demoLogin(item.role)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-left transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
                      >
                        <span className="block text-xs font-bold text-slate-900">
                          {item.label}
                        </span>
                        <span className="mt-1 block text-[10px] text-slate-500">
                          {item.description}
                        </span>
                      </button>
                    ))}
                  </div>
                </motion.form>
              ) : (
                <motion.form
                  key="signup"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  onSubmit={handleSignup}
                  className="space-y-4"
                >
                  <div>
                    <h1 className="text-3xl font-bold tracking-tight">Create account</h1>
                    <p className="mt-2 text-sm text-slate-500">
                      Choose the access level that matches your work.
                    </p>
                  </div>
                  <label className="block text-sm font-semibold text-slate-700">
                    Full name
                    <input
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-400"
                    />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    Email
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-400"
                    />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    Password
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-400"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      ["user", "User", "Submit & track issues", UserRound],
                      ["worker", "Worker", "Resolve assigned tasks", Wrench],
                    ] as const).map(([value, label, description, Icon]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setSignupRole(value)}
                        className={`rounded-xl border p-3 text-left ${
                          signupRole === value
                            ? "border-indigo-300 bg-indigo-50"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <Icon className="h-4 w-4 text-indigo-600" />
                        <p className="mt-2 text-sm font-bold">{label}</p>
                        <p className="mt-1 text-[10px] text-slate-500">{description}</p>
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Admin access is invite-only. Worker access requires approval.
                  </p>
                  {error && (
                    <p role="alert" className="text-xs font-medium text-rose-700">
                      {error}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white"
                  >
                    <UserPlus className="h-4 w-4" /> Create Account
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </motion.div>
        </main>

        <aside className="relative hidden overflow-hidden bg-[#0F172A] p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-indigo-500/25 blur-3xl" />
          <div className="absolute -bottom-28 -left-20 h-96 w-96 rounded-full bg-violet-500/20 blur-3xl" />
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-indigo-300">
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
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span className="text-sm font-medium text-slate-200">{item}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {forgotOpen && (
          <div className="fixed inset-0 z-50 grid place-items-center p-4">
            <motion.button
              type="button"
              aria-label="Close reset password dialog"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setForgotOpen(false)}
              className="absolute inset-0 bg-slate-950/50"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between">
                <div>
                  <KeyRound className="h-5 w-5 text-indigo-600" />
                  <h2 className="mt-3 text-xl font-bold">Reset password</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {resetSent ? (
                <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                  <Mail className="mb-2 h-5 w-5" />
                  Reset instructions have been sent to {resetEmail}.
                </div>
              ) : (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    setResetSent(true);
                  }}
                  className="mt-5 space-y-3"
                >
                  <label className="block text-sm font-semibold text-slate-700">
                    Email
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(event) => setResetEmail(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm"
                    />
                  </label>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white"
                  >
                    Send reset link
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
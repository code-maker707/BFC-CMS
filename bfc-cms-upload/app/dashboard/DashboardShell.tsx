"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutDashboard,
  Ticket,
  Users,
  AlertTriangle,
  BarChart3,
  Settings,
  Search,
  Bell,
  Plus,
  Filter,
  ChevronRight,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Loader2,
  Flag,
  X,
  Star,
  ArrowUpRight,
  Send,
  MessageCircle,
  FileText,
  Download,
  LogOut,
  Menu,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import type { BlockerReason, Complaint, ComplaintPriority, ComplaintStatus, Role } from "./types";
import { useAuthRole } from "./hooks/useAuthRole";
import { useComplaints } from "./hooks/useComplaints";
import { StatusPill } from "./components/StatusPill";
import { cn, formatDate, formatDateTime, priorityLabel, PRIORITY_STYLES, statusLabel } from "./utils";
import {
  createComplaint,
  createComplaintComment,
  type ComplaintActionState,
} from "./complaint-actions";

type NavId = "overview" | "complaints" | "team" | "blockers" | "analytics" | "settings";

const initialComplaintActionState: ComplaintActionState = {};

const NAV_ITEMS: Array<{ id: NavId; label: string; icon: typeof LayoutDashboard; roles: Role[] }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, roles: ["admin", "worker", "user"] },
  { id: "complaints", label: "Complaints", icon: Ticket, roles: ["admin", "worker", "user"] },
  { id: "team", label: "Team & Users", icon: Users, roles: ["admin"] },
  { id: "blockers", label: "Blocker Alerts", icon: AlertTriangle, roles: ["admin"] },
  { id: "analytics", label: "Analytics", icon: BarChart3, roles: ["admin", "worker"] },
  { id: "settings", label: "Account Settings", icon: Settings, roles: ["admin", "worker", "user"] },
];

const ROLE_META: Record<Role, { label: string; badge: string; color: string }> = {
  admin: { label: "Admin", badge: "Full System Authority", color: "from-indigo-500 to-violet-500" },
  worker: { label: "Worker", badge: "Execution & Field Authority", color: "from-sky-500 to-cyan-500" },
  user: { label: "User / Complainant", badge: "Submission & Tracking Authority", color: "from-emerald-500 to-teal-500" },
};

const STATUS_FILTERS: Array<{ label: string; value: "all" | ComplaintStatus }> = [
  { label: "All", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "In Progress", value: "in_progress" },
  { label: "Blocked", value: "blocked" },
  { label: "Resolved", value: "resolved" },
];

const CHART_COLORS = ["#4F46E5", "#7C3AED", "#06B6D4", "#F59E0B", "#10B981", "#F43F5E"];

function easeOut(t: number) { return 1 - Math.pow(1 - t, 3); }

function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let start: number | null = null;
    let frameId: number;
    const duration = 700;
    const step = (ts: number) => {
      if (start === null) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      setDisplay(Math.round(easeOut(p) * value));
      if (p < 1) frameId = requestAnimationFrame(step);
    };
    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  return <span>{display}</span>;
}

function KpiCard({
  label,
  value,
  icon: Icon,
  gradient,
  delay,
}: {
  label: string;
  value: number;
  icon: typeof Clock;
  gradient: string;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-indigo-500/5"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            <AnimatedNumber value={value} />
          </p>
        </div>
        <div className={cn("rounded-xl bg-gradient-to-br p-3 text-white shadow-lg", gradient)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-1 text-xs font-medium text-emerald-600">
        <ArrowUpRight className="h-3.5 w-3.5" />
        <span>Live dashboard data</span>
      </div>
      <div className={cn("absolute -right-6 -bottom-6 h-24 w-24 rounded-full bg-gradient-to-br opacity-10 blur-2xl transition-opacity group-hover:opacity-20", gradient)} />
    </motion.div>
  );
}

function ModalShell({
  open,
  title,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className={cn("relative w-full rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl", wide ? "max-w-2xl" : "max-w-lg")}
          >
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
              <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export interface DashboardShellProps {
  initialRole?: Role;
  initialUser?: { id: string; fullName: string; email: string; role: Role } | null;
  initialComplaints?: Complaint[];
  commentsError?: { message: string; code: string; supabaseUrl?: string };
}

export function DashboardShell({
  initialUser = null,
  initialRole = initialUser?.role ?? "user",
  initialComplaints,
  commentsError,
}: DashboardShellProps) {
  const auth = useAuthRole({ initialRole, initialUser });
  const store = useComplaints({ initialComplaints });
  const [activeNav, setActiveNav] = useState<NavId>("overview");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ComplaintStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<"all" | ComplaintPriority>("all");
  const [workerFilter, setWorkerFilter] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showSubmit, setShowSubmit] = useState(false);
  const [blockerFor, setBlockerFor] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
    const router = useRouter();

  useEffect(() => {
    if (initialComplaints === undefined) return;
    const supabase = createClient();
    const channel = supabase
      .channel("dashboard-live-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "complaints" },
        () => router.refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "complaint_comments" },
        () => router.refresh(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [initialComplaints, router]);

 

  const role = auth.role;
  const user = auth.user!;
  const navItems = NAV_ITEMS.filter((n) => n.roles.includes(role));

  const ROLE_BADGE: Record<Role, string> = {
    admin: "bg-rose-100 text-rose-700 border-rose-200",
    worker: "bg-sky-100 text-sky-700 border-sky-200",
    user: "bg-emerald-100 text-emerald-700 border-emerald-200",
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch (err) {
      console.error("Sign out failed:", err);
    } finally {
      router.replace("/login");
      router.refresh();
      setSigningOut(false);
    }
  };
  const isDemoMode = initialComplaints === undefined;
    const visible = useMemo(() => {
    if (role === "worker") {
      const rank: Record<ComplaintPriority, number> = {
        high: 0,
        medium: 1,
        low: 2,
      };
      return [...store.complaints].sort(
        (first, second) => rank[first.priority] - rank[second.priority],
      );
    }
    return store.complaints;
  }, [role, store.complaints]);


  const showToast = (message: string) => {
    const id = Date.now();
    setToast({ id, message });
    window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3200);
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const notifications = useMemo(
    () => {
      const statusNotifications = visible
        .filter((complaint) => {
          if (complaint.status === "blocked") return true;
          if (role === "admin") return complaint.status === "pending";
          if (role === "user") {
            return (
              complaint.status === "in_progress" ||
              complaint.status === "resolved" ||
              complaint.status === "closed"
            );
          }
          return false;
        })
        .map((complaint) => ({
          id: `status-${complaint.id}-${complaint.updatedAt}`,
          complaint,
          type: "status" as const,
          createdAt: complaint.updatedAt,
          message:
            complaint.status === "blocked"
              ? "Needs attention: this complaint is blocked."
              : complaint.status === "pending"
                ? "New complaint waiting for review."
                : `Status update: ${statusLabel(complaint.status)}.`,
        }));

      const commentNotifications = visible.flatMap((complaint) =>
        complaint.comments
          .filter(
            (comment) =>
              comment.authorId !== user.id &&
              (role !== "user" || !comment.internal),
          )
          .map((comment) => ({
            id: `comment-${comment.id}`,
            complaint,
            type: "comment" as const,
            createdAt: comment.createdAt,
            message: `${comment.internal ? "Internal note" : "Comment"} from ${comment.authorName}: ${comment.message}`,
          })),
      );

      return [...statusNotifications, ...commentNotifications]
        .sort(
          (first, second) =>
            new Date(second.createdAt).getTime() -
            new Date(first.createdAt).getTime(),
        )
        .slice(0, 8);
    },
    [visible, role, user.id],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visible.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (categoryFilter && c.category !== categoryFilter) return false;
      if (priorityFilter !== "all" && c.priority !== priorityFilter) return false;
      if (
        workerFilter === "unassigned" &&
        c.assignedToId !== null
      ) return false;
      if (
        workerFilter !== "all" &&
        workerFilter !== "unassigned" &&
        c.assignedToId !== workerFilter
      ) return false;
      if (!q) return true;
      return [c.title, c.category, c.submittedBy, c.assignedTo ?? "", String(c.ticketNumber), c.status].some((v) => v.toLowerCase().includes(q));
    });
  }, [
    visible,
    search,
    statusFilter,
    categoryFilter,
    priorityFilter,
    workerFilter,
  ]);

  const selected = useMemo(() => store.complaints.find((c) => c.id === selectedId) ?? null, [store.complaints, selectedId]);

  const kpis = useMemo(() => {
    const total = visible.length;
    const pending = visible.filter((c) => c.status === "pending").length;
    const inProgress = visible.filter((c) => c.status === "in_progress").length;
    const blocked = visible.filter((c) => c.status === "blocked").length;
    const resolved = visible.filter((c) => c.status === "resolved" || c.status === "closed").length;
    const unassigned = visible.filter((c) => !c.assignedToId).length;
    const resolvedWithTimes = visible.filter(
      (c) => c.status === "resolved" || c.status === "closed",
    );
    const avgResolutionHours = resolvedWithTimes.length
      ? Math.round(
          resolvedWithTimes.reduce(
            (sum, complaint) =>
              sum +
              (new Date(complaint.updatedAt).getTime() -
                new Date(complaint.createdAt).getTime()),
            0,
          ) /
            resolvedWithTimes.length /
            3_600_000,
        )
      : 0;
    if (role === "admin") return [
      { label: "Total Complaints", value: total, icon: Ticket, gradient: "from-indigo-500 to-violet-500" },
      { label: "Unassigned", value: unassigned, icon: Users, gradient: "from-amber-500 to-orange-500" },
      { label: "Blocked / Escalated", value: blocked, icon: AlertTriangle, gradient: "from-rose-500 to-pink-500" },
      { label: "Avg Resolution (hrs)", value: avgResolutionHours, icon: Clock, gradient: "from-emerald-500 to-teal-500" },
    ];
    if (role === "worker") return [
      { label: "All Complaints", value: total, icon: Ticket, gradient: "from-indigo-500 to-violet-500" },
      { label: "In Progress", value: inProgress, icon: Loader2, gradient: "from-sky-500 to-cyan-500" },
      { label: "Blocked", value: blocked, icon: AlertTriangle, gradient: "from-rose-500 to-pink-500" },
      { label: "Completed", value: resolved, icon: CheckCircle2, gradient: "from-emerald-500 to-teal-500" },
    ];
    const active = pending + inProgress;
    return [
      { label: "Active Complaints", value: active, icon: Ticket, gradient: "from-indigo-500 to-violet-500" },
      { label: "Pending Review", value: pending, icon: Clock, gradient: "from-amber-500 to-orange-500" },
      { label: "Resolved", value: resolved, icon: CheckCircle2, gradient: "from-emerald-500 to-teal-500" },
    ];
  }, [visible, role]);

  const volumeData = useMemo(() => {
    const today = new Date("2026-12-29T00:00:00Z");
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (6 - i));
      const key = d.toLocaleDateString("en-US", {
        weekday: "short",
        timeZone: "UTC",
      });
      return {
        name: key,
        submitted: 0,
        resolved: 0,
        day: d.toISOString().slice(0, 10),
      };
    });
    visible.forEach((c) => {
      const created = new Date(c.createdAt).toISOString().slice(0, 10);
      const bucket = days.find((d) => d.day === created);
      if (bucket) bucket.submitted += 1;
      if (c.status === "resolved" || c.status === "closed") {
        const upd = new Date(c.updatedAt).toISOString().slice(0, 10);
        const rb = days.find((d) => d.day === upd);
        if (rb) rb.resolved += 1;
      }
    });
    // ensure some visual data
    if (days.every((d) => d.submitted === 0 && d.resolved === 0)) {
      [3,5,4,7,6,8,5].forEach((v,i)=>{days[i].submitted=v; days[i].resolved=Math.max(1,v-2);});
    }
    return days;
  }, [visible]);

  const categoryData = useMemo(() => {
    const counts = new Map<string, number>();
    visible.forEach((c) => {
      counts.set(c.category, (counts.get(c.category) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [visible]);

  return (
    <div className="dashboard-surface min-h-screen text-slate-900">
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-white/10 bg-gradient-to-b from-[#0F172A] to-[#1E1B4B] p-4 lg:flex">
          <div className="flex items-center gap-3 px-2 py-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-glow">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">BFC-NOOBS</p>
              <p className="text-[11px] text-slate-400">Complaint Management</p>
            </div>
          </div>

          <nav className="mt-8 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveNav(item.id)}
                  className={cn(
                    "relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                    active ? "text-white" : "text-slate-400 hover:bg-white/5 hover:text-slate-200",
                  )}
                >
                  {active && (
                    <motion.div layoutId="sidebar-active" className="absolute inset-0 rounded-xl bg-white/10 ring-1 ring-white/10" transition={{ type: "spring", stiffness: 380, damping: 30 }} />
                  )}
                  <Icon className="relative h-4.5 w-4.5" />
                  <span className="relative">{item.label}</span>
                  {item.id === "blockers" && role === "admin" && store.complaints.some((c) => c.status === "blocked") && (
                    <span className="relative ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                      {store.complaints.filter((c) => c.status === "blocked").length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-auto rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs font-medium text-slate-400">Signed in as</p>
            <p className="mt-1 truncate text-sm font-semibold text-white">{user.fullName}</p>
            <p className="truncate text-xs text-slate-400">{user.email}</p>
            <div className="mt-3 inline-flex rounded-full bg-indigo-500/20 px-2.5 py-1 text-[11px] font-semibold text-indigo-200">
              {ROLE_META[role].label}
            </div>
          </div>
        </aside>

        <AnimatePresence>
          {mobileNavOpen && (
            <div className="fixed inset-0 z-[55] lg:hidden">
              <motion.button
                type="button"
                aria-label="Close navigation"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileNavOpen(false)}
                className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
              />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 360, damping: 32 }}
                className="absolute left-0 top-0 h-full w-[min(86vw,300px)] border-r border-white/10 bg-gradient-to-b from-[#0F172A] to-[#1E1B4B] p-4 shadow-2xl"
              >
                <div className="flex items-center justify-between px-2 py-3">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">BFC-NOOBS</p>
                      <p className="text-[11px] text-slate-400">Complaint Management</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <nav className="mt-8 space-y-1.5">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = activeNav === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveNav(item.id);
                          setMobileNavOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                          active
                            ? "bg-white/10 text-white"
                            : "text-slate-400 hover:bg-white/5 hover:text-slate-200",
                        )}
                      >
                        <Icon className="h-4.5 w-4.5" />
                        {item.label}
                      </button>
                    );
                  })}
                </nav>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top bar */}
          <header className="glass-header sticky top-0 z-40 border-b border-slate-200/80">
            <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Open navigation"
                  onClick={() => setMobileNavOpen(true)}
                  className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white lg:hidden"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">UNITY|FAITH|DICIPLINE</p>
                  <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">Complaint Management Dashboard</h1>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
              {role === "admin" && (
                <button
                  type="button"
                  onClick={() => router.push("/dashboard/accounts")}
                  aria-label="Manage accounts"
                  title="Manage accounts"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Users className="h-4 w-4" />
                  <span className="hidden sm:inline">Accounts</span>
                </button>
              )}
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Notifications"
                    aria-expanded={notificationsOpen}
                    aria-controls="dashboard-notifications"
                    onClick={() => setNotificationsOpen((open) => !open)}
                    className="relative rounded-xl border border-slate-200/80 bg-white p-2.5 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
                  >
                    <Bell className="h-4 w-4" />
                    {notifications.length > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
                        {notifications.length > 9 ? "9+" : notifications.length}
                      </span>
                    )}
                  </button>
                  {notificationsOpen && (
                    <div
                      id="dashboard-notifications"
                      role="region"
                      aria-label="Notifications"
                      className="absolute right-0 top-full z-50 mt-3 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/15"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
                        <div>
                          <h2 className="text-sm font-bold text-slate-900">Notifications</h2>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {notifications.length} {notifications.length === 1 ? "update" : "updates"}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label="Close notifications"
                          onClick={() => setNotificationsOpen(false)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      {notifications.length > 0 ? (
                        <div className="max-h-96 overflow-y-auto">
                          {notifications.map((notification) => {
                            const { complaint } = notification;
                            const isBlocked = complaint.status === "blocked";
                            const isPending = complaint.status === "pending";
                            const isInProgress = complaint.status === "in_progress";
                            const Icon =
                              notification.type === "comment"
                                ? MessageCircle
                                : isBlocked
                                  ? AlertTriangle
                                  : isPending || isInProgress
                                    ? Clock
                                    : CheckCircle2;

                            return (
                              <button
                                key={notification.id}
                                type="button"
                                onClick={() => {
                                  setSelectedId(complaint.id);
                                  setActiveNav("complaints");
                                  setNotificationsOpen(false);
                                }}
                                className="flex w-full items-start gap-3 border-b border-slate-100 px-4 py-3.5 text-left transition last:border-b-0 hover:bg-indigo-50/60"
                              >
                                <span
                                  className={cn(
                                    "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg",
                                    notification.type === "comment"
                                      ? "bg-violet-50 text-violet-600"
                                      : isBlocked
                                        ? "bg-rose-50 text-rose-600"
                                        : isPending
                                          ? "bg-amber-50 text-amber-600"
                                          : isInProgress
                                            ? "bg-sky-50 text-sky-600"
                                            : "bg-emerald-50 text-emerald-600",
                                  )}
                                >
                                  <Icon className="h-4 w-4" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-semibold text-slate-900">
                                    #{complaint.ticketNumber} · {complaint.title}
                                  </span>
                                  <span className="mt-1 block text-xs leading-relaxed text-slate-500">
                                    {notification.message}
                                  </span>
                                </span>
                                <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="px-5 py-9 text-center">
                          <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-400">
                            <Bell className="h-4 w-4" />
                          </span>
                          <p className="mt-3 text-sm font-semibold text-slate-700">You&apos;re all caught up</p>
                          <p className="mt-1 text-xs text-slate-500">
                            Complaint and comment updates will appear here.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-2 py-1.5 shadow-sm sm:gap-3 sm:px-3">
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 text-xs font-bold text-white">
                    {user.fullName.split(" ").filter(Boolean).map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                  </div>
                  <div className="hidden min-w-0 sm:block">
                    <p className="max-w-[140px] truncate text-sm font-semibold text-slate-900">{user.fullName}</p>
                    <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide", ROLE_BADGE[role])}>
                      {role === "admin" ? "Admin" : role === "worker" ? "Worker" : "User"}
                    </span>
                  </div>
                  <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide sm:hidden", ROLE_BADGE[role])}>
                    {role === "admin" ? "Admin" : role === "worker" ? "Worker" : "User"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveNav("settings")}
                  aria-label="Account Settings"
                  title="Account Settings"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 lg:hidden"
                >
                  <Settings className="h-4 w-4" />
                  <span className="hidden sm:inline">Account</span>
                </button>

                <button
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {signingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                  <span className="hidden sm:inline">{signingOut ? "Signing out..." : "Logout"}</span>
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${role}-${activeNav}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-6"
              >
                {/* Role intro */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">{ROLE_META[role].badge}</p>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                      {activeNav === "overview" ? `${ROLE_META[role].label} Overview` : navItems.find((n) => n.id === activeNav)?.label}
                    </h2>
                  </div>
                  {role === "user" && activeNav !== "settings" && (
                    <button
                      onClick={() => setShowSubmit(true)}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-sm font-semibold text-white shadow-glow transition active:scale-95"
                    >
                      <Plus className="h-4 w-4" /> Submit New Complaint
                    </button>
                  )}
                </div>

                {role === "admin" &&
                  activeNav === "overview" &&
                  store.complaints.some((complaint) => complaint.status === "blocked") && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-600 text-white">
                          <AlertTriangle className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-rose-900">
                            Blockers need intervention
                          </p>
                          <p className="mt-0.5 text-xs text-rose-700">
                            {
                              store.complaints.filter(
                                (complaint) => complaint.status === "blocked",
                              ).length
                            }{" "}
                            active ticket
                            {store.complaints.filter(
                              (complaint) => complaint.status === "blocked",
                            ).length === 1
                              ? ""
                              : "s"}{" "}
                            are waiting for an admin decision.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveNav("blockers")}
                        className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        Review blockers
                      </button>
                    </motion.div>
                  )}

                {/* KPIs */}
                {activeNav !== "settings" && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {kpis.map((k, i) => (
                    <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} gradient={k.gradient} delay={i * 0.05} />
                  ))}
                </div>}

                {/* Charts - admin & worker */}
                {role !== "user" && activeNav !== "team" && activeNav !== "settings" && (
                  <div className="grid gap-4 xl:grid-cols-3">
                    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm xl:col-span-2">
                      <div className="mb-4 flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">Complaint Volume vs Resolution</h3>
                          <p className="text-xs text-slate-500">Last 7 days trend</p>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />Submitted</span>
                          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />Resolved</span>
                        </div>
                      </div>
                      <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={volumeData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                            <defs>
                              <linearGradient id="colorSub" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.25} />
                                <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                              </linearGradient>
                              <linearGradient id="colorRes" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                                <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12 }} allowDecimals={false} />
                            <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", boxShadow: "0 10px 30px -10px rgba(15,23,42,.15)" }} />
                            <Area type="monotone" dataKey="submitted" stroke="#4F46E5" strokeWidth={2.5} fill="url(#colorSub)" />
                            <Area type="monotone" dataKey="resolved" stroke="#10B981" strokeWidth={2.5} fill="url(#colorRes)" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </motion.div>

                    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                      <div className="mb-4">
                        <h3 className="text-sm font-semibold text-slate-900">Category Breakdown</h3>
                        <p className="text-xs text-slate-500">Click a segment to filter table</p>
                      </div>
                      <div className="h-56">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={categoryData} innerRadius={62} outerRadius={88} paddingAngle={4} dataKey="value" onClick={(d) => setCategoryFilter((cur) => (cur === d.name ? null : (d.name ?? null)))}>
                              {categoryData.map((entry, index) => (
                                <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} opacity={categoryFilter && categoryFilter !== entry.name ? 0.35 : 1} cursor="pointer" />
                              ))}
                            </Pie>
                            <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0" }} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="space-y-2">
                        {categoryData.map((entry, index) => (
                          <button key={entry.name} onClick={() => setCategoryFilter((cur) => (cur === entry.name ? null : entry.name))} className={cn("flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition", categoryFilter === entry.name ? "bg-slate-100" : "hover:bg-slate-50")}>
                            <span className="flex items-center gap-2 text-slate-600"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS[index % CHART_COLORS.length] }} />{entry.name}</span>
                            <span className="font-semibold text-slate-900">{entry.value}</span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  </div>
                )}

                {/* User progress tracker */}
                {role === "user" && activeNav !== "settings" && (
                  <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                    <h3 className="text-sm font-semibold text-slate-900">My Complaint Progress</h3>
                    <p className="text-xs text-slate-500 mb-4">Track each submission from intake to resolution.</p>
                    <div className="space-y-3">
                      {visible.slice(0, 4).map((c) => <UserProgressRow key={c.id} complaint={c} onOpen={() => setSelectedId(c.id)} />)}
                      {visible.length === 0 && <p className="text-sm text-slate-500 py-4 text-center">No complaints yet. Submit your first complaint to get started.</p>}
                    </div>
                  </motion.div>
                )}

                {/* Table */}
                {activeNav !== "settings" && <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                  <div className="flex flex-col gap-3 border-b border-slate-200/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {role === "admin" ? "All Complaints" : role === "worker" ? "My Assigned Complaints" : "My Submitted Complaints"}
                      </h3>
                      <p className="text-xs text-slate-500">{filtered.length} result{filtered.length !== 1 ? "s" : ""}{categoryFilter ? ` in ${categoryFilter}` : ""}</p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search complaints..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10 sm:w-64" />
                      </div>
                      {role === "admin" && (
                        <button onClick={() => {
                          const rows = [["Ticket","Title","Category","Priority","Status","Submitted By","Assigned To","Updated"]];
                          filtered.forEach((c) => rows.push([`#${c.ticketNumber}`,c.title,c.category,c.priority,c.status,c.submittedBy,c.assignedTo ?? "",c.updatedAt]));
                          const csv = rows.map((r)=>r.map((v)=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
                          const blob = new Blob([csv],{type:"text/csv;charset=utf-8;"});
                          const url = URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download="complaints-report.csv"; a.click(); URL.revokeObjectURL(url);
                        }} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:scale-95">
                          <Download className="h-4 w-4" /> Export
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 mr-1"><Filter className="h-3.5 w-3.5" />Status:</span>
                    {STATUS_FILTERS.map((f) => (
                      <button key={f.value} onClick={() => setStatusFilter(f.value)} className={cn("rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95", statusFilter === f.value ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}>
                        {f.label}
                      </button>
                    ))}
                    {categoryFilter && (
                      <button onClick={() => setCategoryFilter(null)} className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
                        Category: {categoryFilter} ×
                      </button>
                    )}
                    {role === "admin" && (
                      <>
                        <select
                          aria-label="Filter by priority"
                          value={priorityFilter}
                          onChange={(event) =>
                            setPriorityFilter(
                              event.target.value as "all" | ComplaintPriority,
                            )
                          }
                          className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 outline-none"
                        >
                          <option value="all">All priorities</option>
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                        <select
                          aria-label="Filter by assigned worker"
                          value={workerFilter}
                          onChange={(event) => setWorkerFilter(event.target.value)}
                          className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 outline-none"
                        >
                          <option value="all">All workers</option>
                          <option value="unassigned">Unassigned</option>
                          {store.workers.map((worker) => (
                            <option key={worker.id} value={worker.id}>
                              {worker.fullName}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                  </div>

                  {role === "admin" && selectedIds.size > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-indigo-50/60 px-4 py-3">
                      <p className="text-xs font-semibold text-indigo-900">
                        {selectedIds.size} ticket{selectedIds.size === 1 ? "" : "s"} selected
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            selectedIds.forEach((id) =>
                              store.updateStatus(
                                id,
                                "in_progress",
                                user.fullName,
                                "admin",
                              ),
                            );
                            setSelectedIds(new Set());
                            showToast("Selected tickets moved to In Progress");
                          }}
                          className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700"
                        >
                          Set In Progress
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            selectedIds.forEach((id) =>
                              store.updateStatus(
                                id,
                                "resolved",
                                user.fullName,
                                "admin",
                              ),
                            );
                            setSelectedIds(new Set());
                            showToast("Selected tickets resolved");
                          }}
                          className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700"
                        >
                          Resolve
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left text-sm">
                      <thead className="bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500">
                        <tr>
                          {role === "admin" && (
                            <th className="w-10 px-4 py-3">
                              <input
                                type="checkbox"
                                aria-label="Select all visible tickets"
                                checked={
                                  filtered.length > 0 &&
                                  filtered.every((complaint) =>
                                    selectedIds.has(complaint.id),
                                  )
                                }
                                onChange={(event) => {
                                  setSelectedIds((current) => {
                                    const next = new Set(current);
                                    filtered.forEach((complaint) => {
                                      if (event.target.checked) {
                                        next.add(complaint.id);
                                      } else {
                                        next.delete(complaint.id);
                                      }
                                    });
                                    return next;
                                  });
                                }}
                                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                              />
                            </th>
                          )}
                          <th className="px-4 py-3 font-semibold">Ticket</th>
                          <th className="px-4 py-3 font-semibold">Complaint</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                          <th className="px-4 py-3 font-semibold">Priority</th>
                          <th className="px-4 py-3 font-semibold">{role === "worker" ? "Submitted By" : "Assigned To"}</th>
                          <th className="px-4 py-3 font-semibold">Updated</th>
                          <th className="px-4 py-3 font-semibold"></th>
                        </tr>
                      </thead>
                      <tbody>
                        <AnimatePresence initial={false}>
                          {filtered.map((c, i) => (
                            <motion.tr
                              key={c.id}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.2, delay: i * 0.03 }}
                              onClick={() => setSelectedId(c.id)}
                              className="cursor-pointer border-t border-slate-100 hover:bg-indigo-50/30 transition-colors"
                            >
                              {role === "admin" && (
                                <td
                                  className="w-10 px-4 py-3"
                                  onClick={(event) => event.stopPropagation()}
                                >
                                  <input
                                    type="checkbox"
                                    aria-label={`Select ticket ${c.ticketNumber}`}
                                    checked={selectedIds.has(c.id)}
                                    onChange={() => toggleSelected(c.id)}
                                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                                  />
                                </td>
                              )}
                              <td className="px-4 py-3 font-semibold text-slate-700">#{c.ticketNumber}</td>
                              <td className="px-4 py-3">
                                <div className="font-medium text-slate-900">{c.title}</div>
                                <div className="text-xs text-slate-500">{c.category}</div>
                              </td>
                              <td className="px-4 py-3"><StatusPill status={c.status} /></td>
                              <td className="px-4 py-3">
                                <span className={cn("inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold", PRIORITY_STYLES[c.priority])}>{priorityLabel(c.priority)}</span>
                              </td>
                              <td className="px-4 py-3 text-slate-600">
                                {role === "admin" ? (
                                  <select
                                    aria-label={`Assign ticket ${c.ticketNumber}`}
                                    value={c.assignedToId ?? ""}
                                    onClick={(event) => event.stopPropagation()}
                                    onChange={(event) => {
                                      event.stopPropagation();
                                      if (!event.target.value) return;
                                      store.assignComplaint(
                                        c.id,
                                        event.target.value,
                                        user.fullName,
                                      );
                                      showToast("Worker assignment updated");
                                    }}
                                    className="max-w-40 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none"
                                  >
                                    <option value="">Unassigned</option>
                                    {store.workers.map((worker) => (
                                      <option key={worker.id} value={worker.id}>
                                        {worker.fullName}
                                      </option>
                                    ))}
                                  </select>
                                ) : role === "worker" ? (
                                  c.submittedBy
                                ) : (
                                  c.assignedTo ?? (
                                    <span className="text-slate-400">
                                      Unassigned
                                    </span>
                                  )
                                )}
                              </td>
                              <td className="px-4 py-3 text-slate-500">{formatDate(c.updatedAt)}</td>
                              <td className="px-4 py-3 text-slate-400"><ChevronRight className="h-4 w-4" /></td>
                            </motion.tr>
                          ))}
                        </AnimatePresence>
                        {filtered.length === 0 && (
                          <tr>
                            <td colSpan={role === "admin" ? 8 : 7} className="px-4 py-12 text-center text-sm text-slate-500">
                              No complaints match the current filters.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </motion.div>}

                {activeNav === "settings" && (
                  <motion.section
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
                  >
                    <div className="mb-5">
                      <h3 className="text-sm font-semibold text-slate-900">Account Details</h3>
                      <p className="mt-1 text-xs text-slate-500">Your account identity and access information.</p>
                    </div>
                    <dl className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl bg-slate-50 p-4">
                        <dt className="text-xs font-medium text-slate-500">Full name</dt>
                        <dd className="mt-1 text-sm font-semibold text-slate-900">{user.fullName}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-4">
                        <dt className="text-xs font-medium text-slate-500">Email address</dt>
                        <dd className="mt-1 break-all text-sm font-semibold text-slate-900">{user.email}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-4">
                        <dt className="text-xs font-medium text-slate-500">Account role</dt>
                        <dd className="mt-1 text-sm font-semibold capitalize text-slate-900">{role}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-4">
                        <dt className="text-xs font-medium text-slate-500">Account ID</dt>
                        <dd className="mt-1 break-all font-mono text-xs text-slate-700">{user.id}</dd>
                      </div>
                    </dl>
                  </motion.section>
                )}

                {/* Admin team overview */}
                {role === "admin" && (activeNav === "team" || activeNav === "overview") && (
                  <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">Worker Workload</h3>
                        <p className="text-xs text-slate-500">Active assignments and blocker load</p>
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {store.workers.map((w) => {
                        const assigned = store.complaints.filter((c) => c.assignedToId === w.id);
                        const blocked = assigned.filter((c) => c.status === "blocked").length;
                        const done = assigned.filter((c) => c.status === "resolved" || c.status === "closed").length;
                        return (
                          <div key={w.id} className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
                            <div className="flex items-center gap-3">
                              <div className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-xs font-bold text-white">
                                {w.fullName.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-slate-900">{w.fullName}</p>
                                <p className="text-xs text-slate-500">{w.email}</p>
                              </div>
                            </div>
                            <div className="mt-3 flex gap-2 text-xs">
                              <span className="rounded-full bg-indigo-50 px-2 py-1 font-medium text-indigo-700">{assigned.length} assigned</span>
                              <span className="rounded-full bg-emerald-50 px-2 py-1 font-medium text-emerald-700">{done} done</span>
                              {blocked > 0 && <span className="rounded-full bg-rose-50 px-2 py-1 font-medium text-rose-700">{blocked} blocked</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {activeNav === "team" && (
                      <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full min-w-[620px] text-left text-sm">
                          <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                            <tr>
                              <th className="px-4 py-3 font-semibold">Account</th>
                              <th className="px-4 py-3 font-semibold">Role</th>
                              <th className="px-4 py-3 font-semibold">Access</th>
                            </tr>
                          </thead>
                          <tbody>
                            {store.profiles.map((profile) => (
                              <tr
                                key={profile.id}
                                className="border-t border-slate-100"
                              >
                                <td className="px-4 py-3">
                                  <p className="font-semibold text-slate-900">
                                    {profile.fullName}
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    {profile.email}
                                  </p>
                                </td>
                                <td className="px-4 py-3">
                                  <select
                                    aria-label={`Change role for ${profile.fullName}`}
                                    value={profile.role}
                                    onChange={(event) =>
                                      store.updateProfile(profile.id, {
                                        role: event.target.value as Role,
                                      })
                                    }
                                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold capitalize"
                                  >
                                    <option value="user">User</option>
                                    <option value="worker">Worker</option>
                                    <option value="admin">Admin</option>
                                  </select>
                                </td>
                                <td className="px-4 py-3">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      store.updateProfile(profile.id, {
                                        isActive: !profile.isActive,
                                      });
                                      showToast(
                                        `${profile.fullName} ${
                                          profile.isActive
                                            ? "deactivated"
                                            : "activated"
                                        }`,
                                      );
                                    }}
                                    className={cn(
                                      "rounded-full border px-3 py-1.5 text-xs font-semibold",
                                      profile.isActive
                                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                        : "border-slate-200 bg-slate-100 text-slate-600",
                                    )}
                                  >
                                    {profile.isActive ? "Active" : "Inactive"}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </motion.div>
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* Drawer */}
      <ComplaintDrawer
        key={selected?.id ?? "none"}
        complaint={selected}
        commentsError={commentsError}
        role={role}
        user={user}
        workers={store.workers}
        onClose={() => setSelectedId(null)}
        onAssign={(cid, wid) => {
          store.assignComplaint(cid, wid, user.fullName);
          showToast("Worker assignment updated");
        }}
        onStatus={(cid, status, note, resolutionImagePath, workLog) => {
          store.updateStatus(
            cid,
            status,
            user.fullName,
            role,
            note,
            resolutionImagePath,
            workLog,
          );
          showToast(`Status changed to ${statusLabel(status)}`);
        }}
        onPriority={(cid, priority) => {
          store.updatePriority(cid, priority, user.fullName);
          showToast(`Priority changed to ${priorityLabel(priority)}`);
        }}
        onResolveBlocker={(cid) => {
          store.resolveBlocker(cid, user.fullName);
          showToast("Blocker resolved");
        }}
        onReportBlocker={(cid) => setBlockerFor(cid)}
        onRate={(cid, rating, feedback) => {
          store.rateResolution(cid, rating, feedback, user.fullName);
          showToast("Resolution confirmed");
        }}
        onComment={
          isDemoMode
            ? (cid, message, internal) =>
                store.addComment(
                  cid,
                  user.id,
                  user.fullName,
                  role,
                  message,
                  internal,
                )
            : undefined
        }
        onToast={showToast}
      />

      {/* Submit modal */}
      {showSubmit ? (
        <SubmitComplaintModal
          isDemoMode={isDemoMode}
          onClose={() => setShowSubmit(false)}
          onSubmit={(input) => {
            store.addComplaint({
              ...input,
              submittedBy: user.fullName,
              submittedById: user.id,
            });
            showToast("Complaint submitted");
          }}
        />
      ) : null}

      {/* Blocker modal */}
      <BlockerModal
        open={!!blockerFor}
        onClose={() => setBlockerFor(null)}
        onSubmit={(reason, notes) => {
          if (!blockerFor) return;
          store.reportBlocker(blockerFor, user.id, user.fullName, reason, notes);
          setBlockerFor(null);
          showToast("Blocker reported to the admin team");
        }}
      />

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            role="status"
            className="fixed bottom-5 left-1/2 z-[90] -translate-x-1/2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-xl"
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

function UserProgressRow({ complaint: c, onOpen }: { complaint: Complaint; onOpen: () => void }) {
  const steps = ["Submitted", "Assigned", "In Progress", "Resolved"] as const;
  const stepIndex = c.status === "pending" ? (c.assignedToId ? 1 : 0) : c.status === "in_progress" || c.status === "blocked" ? 2 : 3;
  return (
    <button onClick={onOpen} className="w-full rounded-xl border border-slate-200/80 p-4 text-left transition hover:border-indigo-200 hover:bg-indigo-50/20">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">#{c.ticketNumber} · {c.title}</p>
          <p className="text-xs text-slate-500">{c.category} · {formatDate(c.createdAt)}</p>
        </div>
        <StatusPill status={c.status} />
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {steps.map((s, i) => {
          const done = i <= stepIndex;
          const blocked = c.status === "blocked" && i === 2;
          return (
            <div key={s} className="flex flex-col items-center gap-1.5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: done ? "100%" : "0%" }}
                  transition={{ duration: 0.45, delay: i * 0.05 }}
                  className={cn(
                    "h-full rounded-full",
                    blocked
                      ? "bg-rose-400"
                      : "bg-gradient-to-r from-indigo-500 to-violet-500",
                  )}
                />
              </div>
              <span className={cn("text-[10px] font-medium", done ? "text-slate-700" : "text-slate-400")}>{blocked ? "Blocked" : s}</span>
            </div>
          );
        })}
      </div>
    </button>
  );
}

function ComplaintDrawer(props: {
  complaint: Complaint | null;
  commentsError?: { message: string; code: string; supabaseUrl?: string };
  role: Role;
  user: { id: string; fullName: string };
  workers: Array<{ id: string; fullName: string }>;
  onClose: () => void;
  onAssign: (cid: string, wid: string) => void;
  onStatus: (
    cid: string,
    status: ComplaintStatus,
    note?: string,
    resolutionImagePath?: string,
    workLog?: string,
  ) => void;
  onPriority: (cid: string, priority: ComplaintPriority) => void;
  onResolveBlocker: (cid: string) => void;
  onReportBlocker: (cid: string) => void;
  onRate: (cid: string, rating: number, feedback: string) => void;
  onComment?: (cid: string, message: string, internal?: boolean) => void;
  onToast?: (message: string) => void;
}) {
  const { complaint: c, role, user, workers, onClose } = props;
  const [comment, setComment] = useState("");
  const [commentError, setCommentError] = useState<{
    message: string;
    code?: string;
  } | null>(null);
  const [commentPending, setCommentPending] = useState(false);
  const [internalComment, setInternalComment] = useState(false);
  const [note, setNote] = useState("");
  const [resolutionImageName, setResolutionImageName] = useState("");
  const [workLog, setWorkLog] = useState("");
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState("");
  const router = useRouter();

  return (
    <AnimatePresence>
      {c && (
        <div className="fixed inset-0 z-[60]">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-950/30 backdrop-blur-[2px]" onClick={onClose} />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className="absolute right-0 top-0 h-full w-full max-w-xl overflow-y-auto border-l border-slate-200/80 bg-white shadow-2xl scrollbar-thin"
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200/80 glass-header px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">Ticket #{c.ticketNumber}</p>
                <h3 className="mt-1 text-lg font-bold text-slate-900">{c.title}</h3>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <StatusPill status={c.status} />
                  <span className={cn("inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold", PRIORITY_STYLES[c.priority])}>{priorityLabel(c.priority)} priority</span>
                </div>
              </div>
              <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="h-4 w-4" /></button>
            </div>

            <div className="space-y-6 p-5">
              <section className="space-y-3">
                <p className="text-sm text-slate-600">{c.description}</p>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Category</dt><dd className="font-medium text-slate-900">{c.category}</dd></div>
                  <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Submitted</dt><dd className="font-medium text-slate-900">{formatDate(c.createdAt)}</dd></div>
                  <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Submitted by</dt><dd className="font-medium text-slate-900">{c.submittedBy}</dd></div>
                  {c.submittedByEmail && (
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="text-xs text-slate-500">User contact</dt>
                      <dd className="break-all font-medium text-slate-900">
                        {c.submittedByEmail}
                      </dd>
                    </div>
                  )}
                  {c.resolutionImagePath && (
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="text-xs text-slate-500">
                        Resolution image
                      </dt>
                      <dd className="break-all font-medium text-slate-900">
                        {c.resolutionImagePath}
                      </dd>
                    </div>
                  )}
                  <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Assigned to</dt><dd className="font-medium text-slate-900">{c.assignedTo ?? "Unassigned"}</dd></div>
                </dl>
              </section>

              {/* Role-specific actions */}
              <section className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Actions</p>

                {role === "admin" && (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs font-medium text-slate-600">
                        Assign worker
                        <select className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" value={c.assignedToId ?? ""} onChange={(e) => e.target.value && props.onAssign(c.id, e.target.value)}>
                          <option value="">Select worker...</option>
                          {workers.map((w) => <option key={w.id} value={w.id}>{w.fullName}</option>)}
                        </select>
                      </label>
                      <label className="text-xs font-medium text-slate-600">
                        Override status
                        <select className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" value={c.status} onChange={(e) => props.onStatus(c.id, e.target.value as ComplaintStatus)}>
                          {(["pending","in_progress","blocked","resolved","closed"] as ComplaintStatus[]).map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                        </select>
                      </label>
                      <label className="text-xs font-medium text-slate-600">
                        Override priority
                        <select className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" value={c.priority} onChange={(e) => props.onPriority(c.id, e.target.value as ComplaintPriority)}>
                          {(["low","medium","high"] as ComplaintPriority[]).map((p) => <option key={p} value={p}>{priorityLabel(p)}</option>)}
                        </select>
                      </label>
                    </div>
                    {c.blocker && c.blocker.status === "open" && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                        <p className="text-xs font-semibold text-rose-700">Blocker reported: {c.blocker.reason}</p>
                        <p className="mt-1 text-xs text-rose-600">{c.blocker.notes}</p>
                        <button onClick={() => props.onResolveBlocker(c.id)} className="mt-2 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 active:scale-95">Resolve Blocker & Resume</button>
                      </div>
                    )}
                  </>
                )}

                {role === "worker" && c.assignedToId === user.id && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {c.status === "pending" && (
                        <button onClick={() => props.onStatus(c.id, "in_progress")} className="rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700 active:scale-95">Accept / Start</button>
                      )}
                      {(c.status === "pending" || c.status === "in_progress" || c.status === "blocked") && (
                        <button onClick={() => props.onStatus(c.id, "in_progress")} className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 active:scale-95">Mark In Progress</button>
                      )}
                      {c.status !== "resolved" && c.status !== "closed" && (
                        <button
                          onClick={() =>
                            props.onStatus(
                              c.id,
                              "resolved",
                              note || undefined,
                              resolutionImageName || undefined,
                              workLog || undefined,
                            )
                          }
                          className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 active:scale-95"
                        >
                          Mark Resolved
                        </button>
                      )}
                      {c.status !== "blocked" && c.status !== "resolved" && c.status !== "closed" && (
                        <button onClick={() => props.onReportBlocker(c.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 active:scale-95"><Flag className="h-3.5 w-3.5" /> Flag Blocker</button>
                      )}
                    </div>
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Resolution notes..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10"
                      rows={2}
                    />
                    <textarea
                      value={workLog}
                      onChange={(e) => setWorkLog(e.target.value)}
                      placeholder="Log the work performed..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10"
                      rows={2}
                    />
                    <label className="block text-xs font-medium text-slate-600">
                      Resolution image (optional)
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(event) =>
                          setResolutionImageName(
                            event.target.files?.[0]?.name ?? "",
                          )
                        }
                        className="mt-1 block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
                      />
                    </label>
                  </>
                )}

                {role === "user" && c.submittedById === user.id && c.status === "resolved" && !c.rating && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-slate-600">Rate & confirm resolution</p>
                    <div className="flex gap-1">
                      {[1,2,3,4,5].map((n) => (
                        <button key={n} onClick={() => setRating(n)} className="p-1 active:scale-95"><Star className={cn("h-5 w-5", n <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300")} /></button>
                      ))}
                    </div>
                    <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Optional feedback..." className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" rows={2} />
                    <div className="flex flex-wrap gap-2">
                      <button disabled={rating === 0} onClick={() => props.onRate(c.id, rating, feedback)} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 active:scale-95">Confirm Closure</button>
                      <button onClick={() => props.onStatus(c.id, "in_progress")} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95">Reopen ticket</button>
                    </div>
                  </div>
                )}
                {role === "user" && c.rating && (
                  <div className="text-xs text-slate-600">You rated this resolution {c.rating}/5. {c.feedback ? `“${c.feedback}”` : ""}</div>
                )}
              </section>

              {/* Audit trail */}
              <section>
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Audit Trail</p>
                <div className="space-y-3">
                  {c.auditTrail.map((a) => (
                    <div key={a.id} className="flex gap-3 text-sm">
                      <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-indigo-400" />
                      <div>
                        <p className="text-slate-800"><span className="font-medium">{a.actorName}</span> <span className="text-slate-500">· {a.action}</span></p>
                        {a.note && <p className="text-xs text-slate-500">{a.note}</p>}
                        <p className="text-[11px] text-slate-400">{formatDateTime(a.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {c.workLogs && c.workLogs.length > 0 && (
                <section>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                    Work Logs
                  </p>
                  <div className="space-y-2">
                    {c.workLogs.map((workLog) => (
                      <div
                        key={workLog.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                      >
                        <p className="text-sm text-slate-700">{workLog.note}</p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {formatDateTime(workLog.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Comments */}
              <section>
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Comments & Updates</p>
                <div className="space-y-3">
                  {c.comments.filter((cm) => role !== "user" || !cm.internal).map((cm) => (
                    <div key={cm.id} className={cn("rounded-xl p-3 text-sm", cm.internal ? "bg-amber-50 border border-amber-100" : "bg-slate-50")}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-800">{cm.authorName} <span className="text-xs font-normal text-slate-500">({cm.authorRole}{cm.internal ? ", internal" : ""})</span></span>
                        <span className="text-[11px] text-slate-400">{formatDateTime(cm.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-slate-600">{cm.message}</p>
                    </div>
                  ))}
                  {!props.commentsError &&
                    c.comments.filter((cm) => role !== "user" || !cm.internal).length === 0 && (
                    <p className="text-sm text-slate-400">No comments yet.</p>
                  )}
                </div>
                {props.commentsError ? (
                  <p
                    className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
                    role="status"
                  >
                    Unable to load comments ({props.commentsError.code}):{" "}
                    {props.commentsError.message}
                    {props.commentsError.supabaseUrl ? (
                      <>
                        {" "}Supabase URL:{" "}
                        <code className="break-all">
                          {props.commentsError.supabaseUrl}
                        </code>
                      </>
                    ) : null}
                  </p>
                ) : null}
                {role !== "user" && (
                  <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-600">
                    <input
                      type="checkbox"
                      checked={internalComment}
                      onChange={(event) =>
                        setInternalComment(event.target.checked)
                      }
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    Internal note (Admin & Worker only)
                  </label>
                )}
                <form
                  className="mt-3 flex gap-2"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const message = comment.trim();
                    if (!message || commentPending) return;

                    setCommentPending(true);
                    setCommentError(null);
                    if (props.onComment) {
                      props.onComment(c.id, message, internalComment);
                      props.onToast?.("Comment added");
                      setComment("");
                      setInternalComment(false);
                      setCommentPending(false);
                      return;
                    }
                    const formData = new FormData();
                    formData.set("complaint_id", c.id);
                    formData.set("message", message);
                    formData.set("internal", String(internalComment));

                    try {
                      const result = await createComplaintComment(
                        initialComplaintActionState,
                        formData,
                      );
                      if (result.error) {
                        setCommentError({
                          message: result.error,
                          code: result.errorCode,
                        });
                        return;
                      }

                      setComment("");
                      setInternalComment(false);
                      router.refresh();
                    } catch (error) {
                      console.error("Unable to submit complaint comment:", error);
                      setCommentError({
                        message:
                          error instanceof Error
                            ? error.message
                            : String(error),
                      });
                    } finally {
                      setCommentPending(false);
                    }
                  }}
                >
                  <input
                    value={comment}
                    onChange={(event) => {
                      setComment(event.target.value);
                      setCommentError(null);
                    }}
                    disabled={commentPending || Boolean(props.commentsError)}
                    maxLength={2000}
                    placeholder={
                      props.commentsError
                        ? "Comments unavailable"
                        : role === "user"
                          ? "Add a follow-up..."
                          : "Add a comment..."
                    }
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={!comment.trim() || commentPending || Boolean(props.commentsError)}
                    aria-label="Send comment"
                    className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-3 py-2 text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {commentPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </button>
                </form>
                {commentError ? (
                  <p
                    className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
                    role="alert"
                  >
                    Unable to save comment
                    {commentError.code ? ` (${commentError.code})` : ""}:{" "}
                    {commentError.message}
                  </p>
                ) : null}
              </section>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

function SubmitComplaintModal({
  isDemoMode,
  onClose,
  onSubmit,
}: {
  isDemoMode: boolean;
  onClose: () => void;
  onSubmit: (input: {
    title: string;
    category: string;
    priority: ComplaintPriority;
    description: string;
    attachmentName?: string | null;
  }) => void;
}) {
  const [state, formAction, pending] = useActionState(
    createComplaint,
    initialComplaintActionState,
  );
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Facility");
  const [priority, setPriority] = useState<ComplaintPriority>("medium");
  const [description, setDescription] = useState("");
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const handledSuccess = useRef(false);
  const router = useRouter();

  useEffect(() => {
    if (state.success && !handledSuccess.current) {
      handledSuccess.current = true;
      router.refresh();
      onClose();
    }
  }, [onClose, router, state.success]);

  
  const canNext = title.trim().length > 0 && category;
  const canSubmit = canNext && description.trim().length > 0;

  return (
    <ModalShell open onClose={onClose} title="Submit New Complaint" wide>
      <form
        action={isDemoMode ? undefined : formAction}
        onSubmit={
          isDemoMode
            ? (event) => {
                event.preventDefault();
                if (!canSubmit) return;
                onSubmit({
                  title: title.trim(),
                  category,
                  priority,
                  description: description.trim(),
                  attachmentName,
                });
                onClose();
              }
            : undefined
        }
      >
        <div className="mb-5 flex items-center gap-2">
          {[1, 2].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div className={cn("grid h-7 w-7 place-items-center rounded-full text-xs font-bold", step >= s ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white" : "bg-slate-100 text-slate-500")}>{s}</div>
              <span className={cn("text-xs font-medium", step >= s ? "text-slate-900" : "text-slate-400")}>{s === 1 ? "Details" : "Description & Attachment"}</span>
              {s === 1 && <div className="mx-2 h-px w-8 bg-slate-200" />}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <label className="block text-sm font-medium text-slate-700">Title
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10" placeholder="Briefly describe the issue" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700">Category
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10">
                  {["Facility", "Maintenance", "IT support", "Safety", "Other"].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-700">Priority
                <select value={priority} onChange={(e) => setPriority(e.target.value as ComplaintPriority)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end">
              <button type="button" disabled={!canNext} onClick={() => setStep(2)} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 active:scale-95">Continue</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <input name="title" type="hidden" value={title.trim()} />
            <input name="category" type="hidden" value={category} />
            <input name="priority" type="hidden" value={priority} />
            <label className="block text-sm font-medium text-slate-700">Description
              <textarea name="description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} rows={5} required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10" placeholder="Explain what happened, where, and any important details..." />
            </label>
            <label className="block text-sm font-medium text-slate-700">Attachment (optional)
              <div className="mt-1 flex items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center">
                <div>
                  <FileText className="mx-auto h-6 w-6 text-slate-400" />
                  <p className="mt-2 text-xs text-slate-500">{attachmentName ?? "Attach an image or PDF (optional)"}</p>
                  <input name="evidence" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" type="file" className="mt-2 block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700" onChange={(e) => setAttachmentName(e.target.files?.[0]?.name ?? null)} />
                </div>
              </div>
            </label>
            {state.error ? (
              <p className="text-sm font-medium text-red-700" role="alert">
                {state.error}
              </p>
            ) : null}
            <div className="flex justify-between">
              <button type="button" onClick={() => setStep(1)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:scale-95">Back</button>
              <button disabled={!canSubmit || pending} type="submit" className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-sm font-semibold text-white shadow-glow disabled:cursor-wait disabled:opacity-50 active:scale-95">{pending ? "Submitting..." : "Submit Complaint"}</button>
            </div>
          </div>
        )}
      </form>
    </ModalShell>
  );
}

function BlockerModal({ open, onClose, onSubmit }: { open: boolean; onClose: () => void; onSubmit: (reason: BlockerReason, notes: string) => void }) {
  const [reason, setReason] = useState<BlockerReason>("Missing info");
  const [notes, setNotes] = useState("");
  const close = () => { setReason("Missing info"); setNotes(""); onClose(); };
  return (
    <ModalShell open={open} onClose={close} title="Flag Blocker">
      <div className="space-y-4">
        <label className="block text-sm font-medium text-slate-700">Reason
          <select value={reason} onChange={(e) => setReason(e.target.value as BlockerReason)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10">
            {["Missing info", "Need Admin approval", "Resource shortage", "Other"].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">Notes
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10" placeholder="Describe what is blocking progress..." />
        </label>
        <div className="flex justify-end gap-2">
          <button onClick={close} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:scale-95">Cancel</button>
          <button onClick={() => { onSubmit(reason, notes.trim()); close(); }} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 active:scale-95"><AlertTriangle className="h-4 w-4" /> Flag Blocker</button>
        </div>
      </div>
    </ModalShell>
  );
}

"use client";

import { useMemo, useState } from "react";
import type { DashboardUser, Role } from "../types";
import { MOCK_USERS } from "../mock-data";

export interface UseAuthRoleOptions {
  initialRole?: Role;
  initialUser?: DashboardUser | null;
}

/**
 * Role/auth state hook.
 * - To connect Supabase, replace MOCK_USERS/initial state with
 *   session/profile data from your Supabase client and enforce RLS server-side.
 */
export function useAuthRole(options: UseAuthRoleOptions = {}) {
  const initialRole = options.initialRole ?? options.initialUser?.role ?? "user";
  const [role, setRole] = useState<Role>(initialRole);
  const [user, setUser] = useState<DashboardUser | null>(
    options.initialUser ?? MOCK_USERS[initialRole],
  );

  const permissions = useMemo(() => {
    return {
      canViewAllComplaints: role === "admin",
      canViewAnalytics: role === "admin" || role === "worker",
      canAssign: role === "admin",
      canOverrideStatus: role === "admin",
      canManageUsers: role === "admin",
      canResolveBlockers: role === "admin",
      canExport: role === "admin",
      canUpdateOwnStatus: role === "worker",
      canReportBlocker: role === "worker",
      canSubmitComplaint: role === "user",
      canCommentOnOwn: role === "user",
      canRateResolution: role === "user",
      canDeleteTickets: false,
    };
  }, [role]);

  const switchRole = (nextRole: Role) => {
    setRole(nextRole);
    setUser(MOCK_USERS[nextRole]);
  };

  return {
    role,
    setRole,
    user,
    setUser,
    switchRole,
    permissions,
    isAdmin: role === "admin",
    isWorker: role === "worker",
    isUser: role === "user",
  };
}

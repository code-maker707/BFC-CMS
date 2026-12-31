import { Suspense } from "react";
import { notFound } from "next/navigation";
import DashboardPage from "@/app/dashboard/page";
import type { Role } from "@/app/dashboard/types";

const ROLE_ROUTES: Role[] = ["admin", "user", "worker"];

async function RoleContent({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  if (!ROLE_ROUTES.includes(role as Role)) notFound();

  return <DashboardPage expectedRole={role as Role} />;
}

export default function RolePage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-6 text-slate-400">Loading dashboard...</div>}>
      <RoleContent params={params} />
    </Suspense>
  );
}

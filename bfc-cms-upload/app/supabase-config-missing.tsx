export function SupabaseConfigMissing() {
  return (
    <main className="min-h-screen bg-slate-100 px-5 py-12">
      <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wide text-amber-700">
          Configuration required
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-950">
          Supabase is not configured
        </h1>
        <p className="mt-3 text-slate-600">
          This preview needs Supabase environment variables before it can load
          account and complaint data.
        </p>
        <div className="mt-6 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
          <p className="font-medium text-slate-900">Required variables</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 font-mono text-[13px]">
            <li>NEXT_PUBLIC_SUPABASE_URL</li>
            <li>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</li>
          </ul>
        </div>
        <p className="mt-4 text-sm text-slate-500">
          Copy <code className="rounded bg-slate-100 px-1 py-0.5">.env.example</code>{" "}
          to <code className="rounded bg-slate-100 px-1 py-0.5">.env.local</code>{" "}
          for local development, or add these variables to your deployment
          preview environment.
        </p>
      </div>
    </main>
  );
}

const SUPABASE_CONFIG_ERROR =
  "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.";
let loggedSupabaseHost: string | undefined;

export function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(SUPABASE_CONFIG_ERROR);
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must be a valid absolute URL.");
  }
  if (
    (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") ||
    !parsedUrl.host
  ) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must use HTTP or HTTPS.");
  }

  if (loggedSupabaseHost !== parsedUrl.host) {
    console.info(`[Supabase] Using project URL host: ${parsedUrl.host}`);
    loggedSupabaseHost = parsedUrl.host;
  }

  return { url, publishableKey };
}

export function getSupabaseConfigErrorMessage() {
  return SUPABASE_CONFIG_ERROR;
}

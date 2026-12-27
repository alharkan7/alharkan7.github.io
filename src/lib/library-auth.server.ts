import { createClient } from "@supabase/supabase-js";

export async function canBrowseEbooks(authorization: string | null) {
  const token = authorization?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) return false;
  const authUrl = import.meta.env.NEXT_PUBLIC_SUPABASE_URL || import.meta.env.PUBLIC_SUPABASE_URL;
  const authKey = import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
  if (!authUrl || !authKey) return false;

  const owner = (import.meta.env.LIBRARY_OWNER_EMAIL ?? "raihankalla@gmail.com").trim().toLowerCase();
  const auth = createClient(authUrl, authKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: { user }, error } = await auth.auth.getUser(token);
  return !error && Boolean(user?.email_confirmed_at && user.email?.toLowerCase() === owner);
}


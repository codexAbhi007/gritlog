import { createBrowserClient } from '@supabase/ssr';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

export function isWebCloudConfigured(): boolean {
  return Boolean(URL.startsWith('http') && KEY.length > 10);
}

export function createBrowserSupabase() {
  if (!isWebCloudConfigured()) return null;
  return createBrowserClient(URL, KEY);
}

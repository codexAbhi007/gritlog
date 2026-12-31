import { NextResponse } from 'next/server';

import { createServerSupabase } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const rawNext = searchParams.get('next') ?? '/app';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/app';
  const oauthErr = searchParams.get('error_description') ?? searchParams.get('error');

  if (oauthErr) {
    return NextResponse.redirect(
      `${origin}/app?auth_error=${encodeURIComponent(oauthErr)}`,
    );
  }

  if (code) {
    const sb = await createServerSupabase();
    if (sb) {
      const { error } = await sb.auth.exchangeCodeForSession(code);
      if (error) {
        return NextResponse.redirect(
          `${origin}/app?auth_error=${encodeURIComponent(error.message)}`,
        );
      }
    }
  }

  return NextResponse.redirect(`${origin}${next}`);
}

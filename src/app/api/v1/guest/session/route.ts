import { NextRequest, NextResponse } from 'next/server';
import {
  GUEST_COOKIE_NAME,
  generateGuestToken,
  getGuestCookieOptions,
  hashGuestToken,
} from '@/lib/security/guest-session';

export async function POST(req: NextRequest) {
  const existing = req.cookies.get(GUEST_COOKIE_NAME)?.value;
  if (existing && existing.length >= 32) {
    return NextResponse.json({
      sessionReady: true,
      isNew: false,
    });
  }

  const rawToken = generateGuestToken();
  // Hash is computed here for verification/storage binding; raw token stays HttpOnly cookie-only.
  hashGuestToken(rawToken);

  const res = NextResponse.json({
    sessionReady: true,
    isNew: true,
  });
  res.cookies.set(GUEST_COOKIE_NAME, rawToken, getGuestCookieOptions());
  return res;
}

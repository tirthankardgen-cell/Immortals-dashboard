import { NextRequest } from 'next/server';
import { handle, json, jsonBody, sameOrigin, session } from '@/server/http';
import { invitation, endSession, SESSION_COOKIE, SESSION_MS, startSession } from '@/server/staff';
import { staffSignInAvailable } from '@/server/firebase';
import { reject } from '@/lib/staff';
export const runtime = 'nodejs';
export function GET(req: NextRequest) {
  return handle(async () => json({ staff: await session(req) }));
}
export function POST(req: NextRequest) {
  return handle(async () => {
    const input = await jsonBody(req);
    if (!staffSignInAvailable()) reject(503, 'setup', 'Staff onboarding is awaiting configuration.');
    if (input.action === 'invitation') return json(await invitation(input.email, input.invite));
    const { staff, cookie } = await startSession(input),
      response = json({ staff });
    response.cookies.set(SESSION_COOKIE, cookie, {
      httpOnly: true,
      secure: !process.env.FIREBASE_AUTH_EMULATOR_HOST || new URL(req.url).protocol === 'https:',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MS / 1000,
    });
    return response;
  });
}
export function DELETE(req: NextRequest) {
  return handle(async () => {
    sameOrigin(req);
    await endSession(req.cookies.get(SESSION_COOKIE)?.value);
    const response = json({ signedOut: true });
    response.cookies.delete(SESSION_COOKIE);
    response.headers.set('Clear-Site-Data', '"cache", "storage"');
    return response;
  });
}

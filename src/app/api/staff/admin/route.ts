import { NextRequest } from 'next/server';
import { handle, json, jsonBody, session } from '@/server/http';
import { adminChange, adminOverview } from '@/server/administration';
export const runtime = 'nodejs';
export function GET(req: NextRequest) {
  return handle(async () => {
    await session(req, 'super_admin');
    return json(await adminOverview());
  });
}
export function POST(req: NextRequest) {
  return handle(async () => {
    const input = await jsonBody(req);
    return json(await adminChange(await session(req, 'super_admin'), input));
  });
}

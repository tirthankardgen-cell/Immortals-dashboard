import { NextRequest } from 'next/server';
import { handle, json, jsonBody, session } from '@/server/http';
import { changeStaff } from '@/server/staff';
export function POST(req: NextRequest) {
  return handle(async () => {
    const input = await jsonBody(req);
    await changeStaff(await session(req), input, true);
    return json({ saved: true });
  });
}

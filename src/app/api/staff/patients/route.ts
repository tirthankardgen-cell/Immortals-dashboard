import { NextRequest } from 'next/server';
import { directory } from '@/server/clinical';
import { handle, json, session } from '@/server/http';
export function GET(req: NextRequest) {
  return handle(async () =>
    json(await directory(await session(req, 'doctor'), req.nextUrl.searchParams.get('after') || '')),
  );
}

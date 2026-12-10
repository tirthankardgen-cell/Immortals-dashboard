import { NextRequest } from 'next/server';
import { clinicalRecord } from '@/server/clinical';
import { handle, recordJson, sameOrigin, session } from '@/server/http';
type Context = { params: Promise<{ id: string }> };
export function GET(req: NextRequest, { params }: Context) {
  return handle(async () =>
    recordJson(await clinicalRecord(await session(req, 'doctor'), (await params).id)),
  );
}
export function POST(req: NextRequest, { params }: Context) {
  return handle(async () => {
    sameOrigin(req);
    return recordJson(
      (await clinicalRecord(await session(req, 'doctor'), (await params).id, true)).report,
    );
  });
}

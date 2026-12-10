import { NextRequest } from 'next/server';
import { imageBytes } from '@/server/clinical';
import { handle, session } from '@/server/http';
export function GET(req: NextRequest, { params }: { params: Promise<{ id: string; image: string }> }) {
  return handle(async () => {
    const { id, image } = await params;
    return imageBytes(await session(req, 'doctor'), id, image);
  });
}

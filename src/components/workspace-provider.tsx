'use client';
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { enableAnalytics } from '@/lib/firebase';

type Workspace = { preview: boolean; online: boolean;
  refreshKey: number; refresh: () => void; href: (path: string) => string };
const Context = createContext<Workspace | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const params = useSearchParams(), preview = params.get('view') === 'preview';
  const [online, setOnline] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey(value => value+1), []);
  useEffect(() => {
    const update = () => { setOnline(navigator.onLine); };
    const initial = setTimeout(update, 0);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    if (!preview) void enableAnalytics().catch(() => undefined);
    return () => { clearTimeout(initial);
      window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, [preview]);
  return <Context.Provider value={{ preview, online, refreshKey, refresh,
    href: path => preview ? `${path}${path.includes('?') ? '&' : '?'}view=preview` : path }}>
    {children}
  </Context.Provider>;
}
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error('WorkspaceProvider is required');
  return value;
}

export function useCaptureClock(capturedAt: number | null | undefined, live: boolean) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (live && capturedAt != null && time <= capturedAt + 5000)
        timer = setTimeout(tick, Math.max(250, Math.min(60000, capturedAt - time)));
    };
    timer = setTimeout(tick, 0);
    return () => clearTimeout(timer);
  }, [capturedAt, live]);
  return now;
}

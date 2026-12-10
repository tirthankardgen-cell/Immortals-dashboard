import type { ReactNode } from 'react';
import type { Staff } from '@/lib/staff';
import { WorkspaceProvider } from './workspace-provider';
import { AppShell } from './app-shell';
export function WorkspaceFrame({
  children,
  staff = null,
  preview = false,
}: {
  children: ReactNode;
  staff?: Staff | null;
  preview?: boolean;
}) {
  return (
    <WorkspaceProvider staff={staff} preview={preview}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}

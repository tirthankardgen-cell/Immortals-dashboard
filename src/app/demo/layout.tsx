import { WorkspaceFrame } from '@/components/workspace-frame';
export const metadata = { title: 'Fictional patient demo' };
export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceFrame preview>{children}</WorkspaceFrame>;
}

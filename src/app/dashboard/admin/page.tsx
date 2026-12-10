import { privatePage } from '@/server/http';
import { adminOverview } from '@/server/administration';
import { WorkspaceFrame } from '@/components/workspace-frame';
import { StaffAdmin } from '@/components/staff-admin';
export default async function Page() {
  const staff = await privatePage('/dashboard/admin', 'super_admin');
  return (
    <WorkspaceFrame staff={staff}>
      <StaffAdmin actor={staff.uid} initial={await adminOverview()} />
    </WorkspaceFrame>
  );
}

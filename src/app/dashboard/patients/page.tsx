import { privatePage } from '@/server/http';
import { WorkspaceFrame } from '@/components/workspace-frame';
import { PatientDirectory } from '@/components/patient-directory';
export default async function Page() {
  const staff = await privatePage('/dashboard/patients', 'doctor');
  return (
    <WorkspaceFrame staff={staff}>
      <PatientDirectory />
    </WorkspaceFrame>
  );
}

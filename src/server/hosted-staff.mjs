/** True when both dedicated website accounts belong to the configured browser project. */
export function hostedStaffReady() {
  const project = process.env.STAFF_FIREBASE_PROJECT_ID;
  if (!project || project !== process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) return false;
  try {
    const emails = [process.env.STAFF_IDENTITY_CREDENTIALS, process.env.STAFF_RECORDS_CREDENTIALS].map(
      (raw) => {
        const account = JSON.parse(raw || 'null');
        if (
          !account ||
          (account.project_id || account.projectId) !== project ||
          !(account.private_key || account.privateKey)
        )
          return null;
        return account.client_email || account.clientEmail;
      },
    );
    return emails.every(Boolean) && emails[0] !== emails[1];
  } catch {
    return false;
  }
}

/** Check the entire host binding before opening either Firebase Admin connection.
 * @param {Record<string, string | undefined>} env
 */
export function hostedStaffReady(env = process.env) {
  const project = env.STAFF_FIREBASE_PROJECT_ID;
  if (!project || project !== env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) return false;
  try {
    const emails = [env.STAFF_IDENTITY_CREDENTIALS, env.STAFF_RECORDS_CREDENTIALS].map(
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
    if (!emails.every(Boolean) || emails[0] === emails[1]) return false;
    if (project !== 'immortals-3') return true;
    const database = env.STAFF_FIRESTORE_DATABASE_ID || '(default)';
    const tenant = env.STAFF_AUTH_TENANT_ID || '';
    const staging = database === 'staff-staging';
    if (env.VERCEL_ENV === 'preview' && !staging) return false;
    if (env.VERCEL_ENV === 'production' && staging) return false;
    if (staging) {
      if (!/^staff-staging-[a-z0-9]+$/.test(tenant) || env.STAFF_STORAGE_BUCKET !== project + '-staff-staging') return false;
    } else if (database !== '(default)' || tenant || env.STAFF_STORAGE_BUCKET !== project + '.firebasestorage.app') {
      return false;
    }
    const prefix = 'immortals-web-' + (staging ? 'stage' : 'prod') + '-';
    return emails.every((email, i) => email === prefix + ['auth', 'records'][i] + '@' + project + '.iam.gserviceaccount.com');
  } catch {
    return false;
  }
}

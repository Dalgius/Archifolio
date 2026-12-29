import { revalidateTag } from 'next/cache';
import { PUBLIC_PROJECTS_TAG } from '@/lib/public-data';

const FIRESTORE_ORIGIN = process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === 'true'
  ? 'http://127.0.0.1:8080'
  : 'https://firestore.googleapis.com';

// The Firestore rules decide who the admin is: only the admin can list projects
// without filtering on isPublic, so the token is valid if that read succeeds.
async function isAdmin(authorization: string) {
  const response = await fetch(
    `${FIRESTORE_ORIGIN}/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/databases/(default)/documents/projects?pageSize=1&mask.fieldPaths=isPublic`,
    { headers: { Authorization: authorization }, cache: 'no-store' },
  );
  return response.ok;
}

// Called by the admin area after each change: the public pages are regenerated on their next visit.
export async function POST(request: Request) {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ') || !(await isAdmin(authorization))) {
    return new Response('Unauthorized', { status: 401 });
  }
  revalidateTag(PUBLIC_PROJECTS_TAG);
  return new Response(null, { status: 204 });
}

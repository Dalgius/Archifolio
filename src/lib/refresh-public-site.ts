import { getFirebaseAuth } from './firebase';

// Asks the server to regenerate the public pages after an admin change. If it fails the change
// is saved anyway: the public site picks it up when its cache expires.
export async function refreshPublicSite() {
  try {
    const token = await getFirebaseAuth().currentUser?.getIdToken();
    if (!token) return;
    const response = await fetch('/api/revalidate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      keepalive: true,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (error) {
    console.error('Error refreshing the public site:', error);
  }
}

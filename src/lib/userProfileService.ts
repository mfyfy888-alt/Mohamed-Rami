import type {User} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {OperationType, db, handleFirestoreError} from './firebase';

export type AuthProviderId = 'google.com' | 'password' | 'other';

export interface UserProfileDoc {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  provider: AuthProviderId;
  emailVerified: boolean;
  createdAt?: Timestamp | null;
  lastLoginAt?: Timestamp | null;
}

function sanitizeSafePhotoUrl(raw?: string | null): string {
  const val = (raw || '').trim().slice(0, 1000);
  if (!val) return '';
  if (val.startsWith('https://') || val.startsWith('http://') || /^\/[^/]/.test(val)) {
    return val;
  }
  return '';
}

function resolveProvider(user: User): AuthProviderId {
  const providerId = user.providerData?.[0]?.providerId || '';
  if (providerId === 'google.com') return 'google.com';
  if (providerId === 'password') return 'password';
  return 'other';
}

export async function syncClientProfile(user: User): Promise<void> {
  if (!user.uid || !user.email) return;
  if (!/^[a-zA-Z0-9_\-]+$/.test(user.uid)) return;

  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = (user.displayName || user.email.split('@')[0] || 'Client')
    .trim()
    .slice(0, 120);
  const photoURL = sanitizeSafePhotoUrl(user.photoURL);
  const provider = resolveProvider(user);
  const emailVerified = Boolean(user.emailVerified);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: user.email.slice(0, 180),
        displayName,
        photoURL,
        provider,
        emailVerified,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        photoURL,
        provider,
        emailVerified,
        lastLoginAt: serverTimestamp(),
      });
    }
  } catch (error) {
    // Log silently so auth flow is never blocked for the client UI
    console.warn(`[userProfileService] Could not sync ${path}:`, error);
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfileDoc[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('lastLoginAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawProvider = String(data.provider || 'other');
      const provider: AuthProviderId =
        rawProvider === 'google.com' || rawProvider === 'password' ? rawProvider : 'other';
      return {
        uid: String(data.uid || d.id),
        email: String(data.email || ''),
        displayName: String(data.displayName || ''),
        photoURL: String(data.photoURL || ''),
        provider,
        emailVerified: Boolean(data.emailVerified),
        createdAt: (data.createdAt as Timestamp) ?? null,
        lastLoginAt: (data.lastLoginAt as Timestamp) ?? null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteUserProfileAdmin(uid: string): Promise<void> {
  const cleanUid = uid.trim();
  if (!cleanUid || !/^[a-zA-Z0-9_\-]+$/.test(cleanUid)) return;
  const path = `users/${cleanUid}`;
  try {
    await deleteDoc(doc(db, 'users', cleanUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

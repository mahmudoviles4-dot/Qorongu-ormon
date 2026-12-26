import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { getFirestore, doc, getDoc, getDocFromServer, setDoc, serverTimestamp } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { DEFAULT_APPEARANCE, DEFAULT_SETTINGS, DEFAULT_STATS, PlayerProfileDoc } from '../shared/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGoogleAccount() {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutAccount() {
  await signOut(auth);
}

const VALID_NAME_RE = /^[\w\s\-'.]{1,24}$/;
export function sanitizeNickname(raw: string): string {
  const t = raw.trim().slice(0, 24);
  if (VALID_NAME_RE.test(t)) return t;
  return t.replace(/[^\w\s\-'.]/g, '').slice(0, 24) || 'Survivor';
}

export async function loadPlayerProfile(uid: string): Promise<PlayerProfileDoc | null> {
  const path = `profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    if (!snap.exists()) return null;
    return snap.data() as PlayerProfileDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePlayerProfile(uid: string, profile: Omit<PlayerProfileDoc, 'updatedAt' | 'createdAt'>, isNew = false): Promise<void> {
  const path = `profiles/${uid}`;
  const cleanNickname = sanitizeNickname(profile.nickname || 'Survivor');
  const boundedInventory = (profile.inventory || [])
    .slice(0, 48)
    .map((s) => ({ itemId: String(s.itemId).slice(0, 32), quantity: Math.max(0, Math.min(999, Math.floor(s.quantity))) }));

  const payload = {
    uid,
    nickname: cleanNickname,
    photoURL: String(profile.photoURL || '').slice(0, 300),
    appearance: { ...DEFAULT_APPEARANCE, ...profile.appearance },
    inventory: boundedInventory,
    stats: { ...DEFAULT_STATS, ...profile.stats },
    settings: { ...DEFAULT_SETTINGS, ...profile.settings },
    lastRoomCode: String(profile.lastRoomCode || '').slice(0, 8),
    cluesFound: (profile.cluesFound || []).slice(0, 20).map((c) => String(c).slice(0, 24)),
    updatedAt: serverTimestamp(),
    ...(isNew ? { createdAt: serverTimestamp() } : {}),
  };

  try {
    await setDoc(doc(db, 'profiles', uid), payload, { merge: !isNew });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

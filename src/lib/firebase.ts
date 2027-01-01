import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  type FirestoreSettings,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
const firestoreSettings = {
  experimentalAutoDetectLongPolling: true,
  useFetchStreams: false,
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
} as FirestoreSettings;

export const db = (() => {
  try {
    return initializeFirestore(app, firestoreSettings, firebaseConfig.firestoreDatabaseId);
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
})();

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'malikabubakkar523@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  BOOTSTRAPPED_ADMIN_EMAIL,
  'shaheer.dev.ali@gmail.com',
] as const;

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return BOOTSTRAPPED_ADMIN_EMAILS.some((entry) => entry.toLowerCase() === normalized);
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithEmail(email: string, password: string) {
  const cleanEmail = email.trim();
  try {
    return await signInWithEmailAndPassword(auth, cleanEmail, password);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    const trimmedPassword = password.trim();
    if (
      (code === 'auth/invalid-credential' || code === 'auth/wrong-password') &&
      trimmedPassword &&
      trimmedPassword !== password
    ) {
      return signInWithEmailAndPassword(auth, cleanEmail, trimmedPassword);
    }
    throw err;
  }
}

export async function registerWithEmail(fullName: string, email: string, password: string) {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (fullName.trim()) {
    await updateProfile(credential.user, { displayName: fullName.trim() });
  }
  try {
    await sendEmailVerification(credential.user);
  } catch {
    // Non-blocking if email dispatch is temporarily rate-limited
  }
  return credential;
}

function getIsolatedSecondaryAuth(appName: string) {
  const secondaryApp =
    getApps().find((a) => a.name === appName) || initializeApp(firebaseConfig, appName);
  try {
    return initializeAuth(secondaryApp, { persistence: inMemoryPersistence });
  } catch {
    return getAuth(secondaryApp);
  }
}

export async function createStaffAuthUser(
  fullName: string,
  email: string,
  password: string,
  options?: { skipVerificationEmail?: boolean }
) {
  const secondaryAuth = getIsolatedSecondaryAuth('StaffProvisioner');
  try {
    const credential = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password);
    if (fullName.trim()) {
      await updateProfile(credential.user, { displayName: fullName.trim() });
    }
    let verificationEmailSent = false;
    if (!options?.skipVerificationEmail) {
      try {
        await sendEmailVerification(credential.user);
        verificationEmailSent = true;
      } catch {
        verificationEmailSent = false;
      }
    }
    return {
      uid: credential.user.uid,
      email: credential.user.email || email.trim(),
      verificationEmailSent,
    };
  } finally {
    await signOut(secondaryAuth).catch(() => {});
  }
}

export async function createStudentAuthUser(fullName: string, email: string, password: string) {
  const secondaryAuth = getIsolatedSecondaryAuth('StudentProvisioner');
  try {
    const credential = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password);
    if (fullName.trim()) {
      await updateProfile(credential.user, { displayName: fullName.trim() });
    }
    try {
      await sendEmailVerification(credential.user);
    } catch {
      // Non-blocking if email dispatch is temporarily rate-limited
    }
    return { uid: credential.user.uid, email: credential.user.email || email.trim() };
  } finally {
    await signOut(secondaryAuth).catch(() => {});
  }
}

export async function changeCurrentUserPassword(currentPassword: string, newPassword: string) {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('No active signed-in account found.');
  }
  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
  if (!hasPasswordProvider) {
    throw new Error(
      'Your account is linked via Google Sign-In. Use "Send Password Setup Email" to create a direct password.'
    );
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

export async function sendPasswordReset(email: string) {
  return sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationForCredentials(email: string, password: string) {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  try {
    if (!credential.user.emailVerified) {
      await sendEmailVerification(credential.user);
    }
    return { alreadyVerified: credential.user.emailVerified };
  } finally {
    await signOut(auth);
  }
}

export function getAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return `Invalid email or password (${code}). Check spelling & capitals using the eye icon. If this email already existed via Google or an older password, use "Forgot password?" or update it in Firebase Console → Authentication → Users.`;
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication. Re-enable it in Firebase Console → Authentication → Users.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists in Firebase Authentication. Open Firebase Console → Authentication → Users to delete/reset it, or use "Forgot password?".';
    case 'auth/weak-password':
      return 'Password must be at least 8 characters and include uppercase, lowercase, and a number.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes and try again.';
    case 'auth/operation-not-allowed':
      return 'Email & Password sign-in is not enabled yet in Firebase Console. Please enable Email/Password under Authentication → Sign-in method, or use Continue with Google.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before finishing.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in before changing your password.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export async function signOutUser() {
  return signOut(auth);
}

export async function testConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    const isTransientOffline =
      (typeof navigator !== 'undefined' && !navigator.onLine) ||
      code === 'unavailable' ||
      msg.includes('client is offline') ||
      msg.includes('network');
    if (!isTransientOffline && (code === 'invalid-argument' || code === 'failed-precondition' || msg.includes('configuration'))) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : 'firestore-error';
  const rawMessage = error instanceof Error ? error.message : String(error);

  if (import.meta.env.DEV) {
    console.error('[firestore]', {
      code,
      operationType,
      path: path || 'unknown',
      signedIn: Boolean(auth.currentUser),
      emailVerified: Boolean(auth.currentUser?.emailVerified),
      detail: rawMessage.slice(0, 240),
    });
  }

  if (code === 'permission-denied' || rawMessage.toLowerCase().includes('permission')) {
    throw new Error('You do not have permission to perform this action.');
  }
  throw new Error('Unable to complete this request right now. Please try again.');
}

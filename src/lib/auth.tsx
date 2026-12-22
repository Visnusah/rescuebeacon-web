import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError, connectAuth } from './api';
import type { Staff } from './types';

declare const __DEMO__: boolean;
export const DEMO = __DEMO__;

const env = import.meta.env;
const firebaseConfig = {
  apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY as string | undefined,
  authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.EXPO_PUBLIC_FIREBASE_APP_ID as string | undefined,
};
export const AUTH_CONFIGURED = DEMO || Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

export type Session =
  | { readonly kind: 'loading' }
  | { readonly kind: 'signed_out' }
  | { readonly kind: 'verify_email'; readonly email: string }
  | { readonly kind: 'no_access'; readonly email: string }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'ready'; readonly staff: Staff };

/** Firebase is loaded on demand, so the demo never touches it. */
async function firebase() {
  const [{ initializeApp, getApps }, auth] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
  ]);
  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  return { ...auth, auth: auth.getAuth(app) };
}

const DEMO_KEY = 'rb.demo.user';

function authMessage(error: unknown): string {
  switch ((error as { code?: string } | null)?.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password is incorrect.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/email-already-in-use':
      return 'This email already has an account. Sign in instead, with the same password as in the app.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'Use a password of at least 8 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes, then try again.';
    case 'auth/network-request-failed':
      return 'No connection. Check your internet and try again.';
    case 'auth/operation-not-allowed':
      return 'Email sign-in is switched off in the Firebase project.';
    default:
      return 'That didn’t work. Try again.';
  }
}

interface AuthValue {
  readonly session: Session;
  /** These return an error message, or null on success. */
  signIn(email: string, password: string): Promise<string | null>;
  createAccount(email: string, password: string): Promise<string | null>;
  resetPassword(email: string): Promise<string | null>;
  resendVerification(): Promise<string | null>;
  demoSignIn(uid: string): void;
  signOut(): Promise<void>;
  /** Checks the account again, e.g. after clicking the verification link. */
  recheck(): Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth outside AuthProvider');
  return value;
}

/** The signed-in staff member. Only for components rendered inside the signed-in shell. */
export function useStaff(): Staff {
  const { session } = useAuth();
  if (session.kind !== 'ready') throw new Error('useStaff outside the console');
  return session.staff;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session>({ kind: 'loading' });
  const queryClient = useQueryClient();

  const loadStaff = useCallback(async (email: string) => {
    try {
      const { staff } = await api<{ staff: Staff }>('GET', '/staff/me');
      setSession({ kind: 'ready', staff });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.code === 'EMAIL_NOT_VERIFIED') setSession({ kind: 'verify_email', email });
      else if (error.code === 'NOT_STAFF') setSession({ kind: 'no_access', email });
      else if (error.status === 401) setSession({ kind: 'signed_out' });
      else setSession({ kind: 'error', message: error.message });
    }
  }, []);

  const signOut = useCallback(async () => {
    if (DEMO) sessionStorage.removeItem(DEMO_KEY);
    else {
      const fb = await firebase();
      await fb.signOut(fb.auth);
    }
    queryClient.clear();
    setSession({ kind: 'signed_out' });
  }, [queryClient]);

  const recheck = useCallback(async () => {
    if (DEMO) {
      const uid = sessionStorage.getItem(DEMO_KEY);
      return uid ? loadStaff(uid) : setSession({ kind: 'signed_out' });
    }
    const { auth } = await firebase();
    if (!auth.currentUser) return setSession({ kind: 'signed_out' });
    // A fresh token carries the new email_verified claim.
    await auth.currentUser.reload().catch(() => {});
    await auth.currentUser.getIdToken(true).catch(() => {});
    return loadStaff(auth.currentUser.email ?? '');
  }, [loadStaff]);

  useEffect(() => {
    connectAuth(
      async () => {
        if (DEMO) {
          const uid = sessionStorage.getItem(DEMO_KEY);
          return uid ? `demo:${uid}` : null;
        }
        const { auth } = await firebase();
        return (await auth.currentUser?.getIdToken()) ?? null;
      },
      () => setSession({ kind: 'signed_out' })
    );
    if (DEMO) {
      void recheck();
      return;
    }
    if (!AUTH_CONFIGURED) {
      setSession({ kind: 'signed_out' });
      return;
    }
    let unsubscribe = () => {};
    let cancelled = false;
    void firebase().then((fb) => {
      if (cancelled) return;
      unsubscribe = fb.onAuthStateChanged(fb.auth, (user) => {
        if (user) void loadStaff(user.email ?? '');
        else setSession({ kind: 'signed_out' });
      });
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [loadStaff, recheck]);

  const value = useMemo<AuthValue>(() => {
    const attempt = async (run: (fb: Awaited<ReturnType<typeof firebase>>) => Promise<unknown>) => {
      try {
        await run(await firebase());
        return null;
      } catch (error) {
        return authMessage(error);
      }
    };
    return {
      session,
      signIn: (email, password) =>
        attempt((fb) => fb.signInWithEmailAndPassword(fb.auth, email, password)),
      createAccount: (email, password) =>
        attempt(async (fb) => {
          const { user } = await fb.createUserWithEmailAndPassword(fb.auth, email, password);
          await fb.sendEmailVerification(user);
        }),
      resetPassword: (email) => attempt((fb) => fb.sendPasswordResetEmail(fb.auth, email)),
      resendVerification: () =>
        attempt(async (fb) => {
          if (fb.auth.currentUser) await fb.sendEmailVerification(fb.auth.currentUser);
        }),
      demoSignIn: (uid) => {
        sessionStorage.setItem(DEMO_KEY, uid);
        queryClient.clear();
        void recheck();
      },
      signOut,
      recheck,
    };
  }, [session, signOut, recheck, queryClient]);

  return <AuthContext value={value}>{children}</AuthContext>;
}

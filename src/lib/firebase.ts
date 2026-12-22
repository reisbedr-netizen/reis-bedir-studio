import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type UserCredential,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Ensure local persistence across tabs and redirects
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Ignore environments where persistence cannot be customized
});

export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export const signInWithGoogle = (timeoutMs = 30000): Promise<UserCredential> => {
  return new Promise<UserCredential>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      const timeoutErr = new Error(
        'Google giriş penceresinden zamanında yanıt alınamadı.',
      ) as Error & { code?: string };
      timeoutErr.code = 'auth/popup-timeout';
      reject(timeoutErr);
    }, timeoutMs);

    signInWithPopup(auth, googleAuthProvider)
      .then((cred) => {
        window.clearTimeout(timer);
        resolve(cred);
      })
      .catch((err) => {
        window.clearTimeout(timer);
        reject(err);
      });
  });
};

let appSessionToken: string | null = null;

export const setAppSessionToken = (token: string | null) => {
  appSessionToken = token;
};

export const getAppSessionToken = (): string | null => appSessionToken;

export const signInWithGoogleRedirect = () => signInWithRedirect(auth, googleAuthProvider);
export const readGoogleRedirectResult = () => getRedirectResult(auth);
export const logOut = async () => {
  appSessionToken = null;
  await signOut(auth).catch(() => {
    // Ignore if no Firebase session exists
  });
};

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const buildHeaders = (token: string) => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return headers;
  };

  if (appSessionToken) {
    return fetch(input, { ...init, headers: buildHeaders(appSessionToken) });
  }

  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Oturum açmanız gerekiyor.');
  }

  const token = await user.getIdToken();
  const res = await fetch(input, { ...init, headers: buildHeaders(token) });
  if (res.status === 401) {
    const freshToken = await user.getIdToken(true);
    return fetch(input, { ...init, headers: buildHeaders(freshToken) });
  }
  return res;
}

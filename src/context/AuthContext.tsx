import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserProfile, updateUserProfile } from '../services/firestoreService';
import type { Address, UserProfile } from '../types/commerce';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  accountDisabled: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<{ verificationSent: boolean }>;
  sendPasswordReset: (email: string) => Promise<void>;
  confirmPasswordResetAction: (oobCode: string, newPassword: string) => Promise<void>;
  changeUserPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  saveProfileDetails: (updates: { displayName: string; phone?: string; addresses?: Address[] }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Please enable it there or use Google Sign-In.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completion.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return err instanceof Error ? err.message : 'Authentication failed.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [accountDisabled, setAccountDisabled] = useState(false);

  const verifyServerIdentity = useCallback(async (firebaseUser: User, forceRefresh = false) => {
    try {
      const token = await firebaseUser.getIdToken(forceRefresh);
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { isAdmin?: boolean; disabled?: boolean };
        setIsAdmin(Boolean(data.isAdmin));
        setAccountDisabled(Boolean(data.disabled));
        return;
      }
    } catch {
      // Fallback handled below
    }
    setIsAdmin(false);
    setAccountDisabled(false);
  }, []);

  const syncUserSession = useCallback(
    async (nextUser: User | null, forceTokenRefresh = false) => {
      setUser(nextUser);
      if (nextUser) {
        await verifyServerIdentity(nextUser, forceTokenRefresh);
        if (nextUser.emailVerified) {
          try {
            const prof = await ensureUserProfile(
              nextUser.uid,
              nextUser.email || '',
              nextUser.displayName || ''
            );
            setProfile(prof);
            if (prof.status === 'disabled') {
              setAccountDisabled(true);
              setIsAdmin(false);
            }
          } catch {
            setProfile({
              uid: nextUser.uid,
              email: nextUser.email || '',
              displayName: nextUser.displayName || 'Nova Member',
              status: 'active',
            });
          }
        } else {
          setProfile({
            uid: nextUser.uid,
            email: nextUser.email || '',
            displayName: nextUser.displayName || 'Nova Member',
            status: 'active',
          });
        }
      } else {
        setProfile(null);
        setIsAdmin(false);
        setAccountDisabled(false);
      }
      setAuthReady(true);
    },
    [verifyServerIdentity]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      syncUserSession(nextUser);
    });
    return unsub;
  }, [syncUserSession]);

  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      throw new Error(formatAuthError(err));
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      throw new Error(formatAuthError(err));
    }
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      let verificationSent = false;
      try {
        await sendEmailVerification(cred.user);
        verificationSent = true;
      } catch {
        verificationSent = false;
      }
      return { verificationSent };
    } catch (err) {
      throw new Error(formatAuthError(err));
    }
  };

  const sendPasswordReset = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(formatAuthError(err));
    }
  };

  const confirmPasswordResetAction = async (oobCode: string, newPassword: string) => {
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
    } catch (err) {
      throw new Error(formatAuthError(err));
    }
  };

  const changeUserPassword = async (currentPassword: string, newPassword: string) => {
    if (!auth.currentUser || !auth.currentUser.email) {
      throw new Error('No email-authenticated account is signed in.');
    }
    try {
      const credential = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, newPassword);
    } catch (err) {
      throw new Error(formatAuthError(err));
    }
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) throw new Error('Sign in required.');
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      throw new Error(formatAuthError(err));
    }
  };

  const refreshVerificationStatus = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await syncUserSession(auth.currentUser, true);
    return Boolean(auth.currentUser.emailVerified);
  };

  const saveProfileDetails = async (updates: { displayName: string; phone?: string; addresses?: Address[] }) => {
    if (!auth.currentUser) throw new Error('Sign in required.');
    if (!auth.currentUser.emailVerified) {
      throw new Error('Please verify your email address before saving profile changes.');
    }
    await updateUserProfile(auth.currentUser.uid, updates);
    setProfile((prev) =>
      prev
        ? { ...prev, ...updates }
        : {
            uid: auth.currentUser!.uid,
            email: auth.currentUser!.email || '',
            displayName: updates.displayName,
            phone: updates.phone,
            addresses: updates.addresses,
            status: 'active',
          }
    );
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        accountDisabled,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        confirmPasswordResetAction,
        changeUserPassword,
        resendVerificationEmail,
        refreshVerificationStatus,
        saveProfileDetails,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

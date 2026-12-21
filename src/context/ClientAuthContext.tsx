import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {onAuthStateChanged, signOut, type User} from 'firebase/auth';
import {auth} from '../lib/firebase';
import {syncClientProfile} from '../lib/userProfileService';

interface ClientAuthContextValue {
  user: User | null;
  loading: boolean;
  isAuthModalOpen: boolean;
  authModalReason: string | null;
  openAuthModal: (reason?: string) => void;
  closeAuthModal: () => void;
  signOutClient: () => Promise<void>;
  signOutNoticeId: number | null;
  clearSignOutNotice: () => void;
}

const ClientAuthContext = createContext<ClientAuthContextValue | null>(null);

export const ClientAuthProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState<string | null>(null);
  const [signOutNoticeId, setSignOutNoticeId] = useState<number | null>(null);
  const lastSyncedUidRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setLoading(false);

      if (fbUser) {
        setIsAuthModalOpen(false);
        setAuthModalReason(null);
        if (lastSyncedUidRef.current !== fbUser.uid) {
          lastSyncedUidRef.current = fbUser.uid;
          void syncClientProfile(fbUser);
        }
      } else {
        lastSyncedUidRef.current = null;
      }
    });
    return () => unsubscribe();
  }, []);

  const openAuthModal = useCallback((reason?: string) => {
    setAuthModalReason(reason ?? null);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
    setAuthModalReason(null);
  }, []);

  const clearSignOutNotice = useCallback(() => {
    setSignOutNoticeId(null);
  }, []);

  const signOutClient = useCallback(async () => {
    await signOut(auth);
    setSignOutNoticeId(Date.now());
  }, []);

  const value = useMemo<ClientAuthContextValue>(
    () => ({
      user,
      loading,
      isAuthModalOpen,
      authModalReason,
      openAuthModal,
      closeAuthModal,
      signOutClient,
      signOutNoticeId,
      clearSignOutNotice,
    }),
    [
      user,
      loading,
      isAuthModalOpen,
      authModalReason,
      openAuthModal,
      closeAuthModal,
      signOutClient,
      signOutNoticeId,
      clearSignOutNotice,
    ],
  );

  return (
    <ClientAuthContext.Provider value={value}>{children}</ClientAuthContext.Provider>
  );
};

export function useClientAuth(): ClientAuthContextValue {
  const ctx = useContext(ClientAuthContext);
  if (!ctx) {
    throw new Error('useClientAuth must be used within a ClientAuthProvider');
  }
  return ctx;
}

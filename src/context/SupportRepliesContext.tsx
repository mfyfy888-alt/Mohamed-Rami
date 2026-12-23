import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {useLocation} from 'react-router-dom';
import {isAdminPathname} from '../lib/adminRoute';
import {
  SUPPORT_TICKETS_EVENT,
  getSavedClientTickets,
  markAllTicketRepliesSeenLocal,
  removeSavedClientTicketLocal,
  removeSavedClientTicketsLocal,
  subscribeSupportReply,
  type SavedClientTicket,
  type SupportIssueType,
  type SupportReplyDoc,
  type SupportResolutionFeedback,
  type SupportTicketStatus,
} from '../lib/supportService';

export interface ClientSupportThread {
  id: string;
  issueType: SupportIssueType;
  message: string;
  createdAtMs: number;
  status: SupportTicketStatus;
  adminReply: string;
  replyCount: number;
  resolutionFeedback: SupportResolutionFeedback;
  resolutionReplyCount: number;
  seenReplyCount: number;
  unreadCount: number;
  updatedAtMs: number;
}

export function isSupportThreadResolved(
  thread: Pick<
    ClientSupportThread,
    'replyCount' | 'resolutionFeedback' | 'resolutionReplyCount'
  >,
): boolean {
  return (
    thread.replyCount > 0 &&
    thread.resolutionReplyCount === thread.replyCount &&
    thread.resolutionFeedback === 'resolved'
  );
}

interface SupportRepliesContextValue {
  threads: ClientSupportThread[];
  unreadCount: number;
  latestUnreadThread: ClientSupportThread | null;
  supportOpen: boolean;
  setSupportOpen: (open: boolean) => void;
  bannerDismissed: boolean;
  dismissBanner: () => void;
  openSupportToReplies: () => void;
  markAllRepliesSeen: () => void;
  removeThread: (ticketId: string) => void;
  clearResolvedThreads: () => number;
  activeView: 'new' | 'replies';
  setActiveView: (view: 'new' | 'replies') => void;
}

const SupportRepliesContext = createContext<SupportRepliesContextValue | null>(null);

function playSoftClientChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [
      {freq: 659.25, start: 0, dur: 0.18}, // E5
      {freq: 880, start: 0.11, dur: 0.28}, // A5
    ];
    notes.forEach(({freq, start, dur}) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.28, now + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.03);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Autoplay policy may block before interaction
  }
}

export const SupportRepliesProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {pathname} = useLocation();
  const isAdmin = isAdminPathname(pathname);

  const [savedTickets, setSavedTickets] = useState<SavedClientTicket[]>(() =>
    getSavedClientTickets(),
  );
  const [replyMap, setReplyMap] = useState<Record<string, SupportReplyDoc>>({});
  const [supportOpen, setSupportOpen] = useState(false);
  const [activeView, setActiveView] = useState<'new' | 'replies'>('new');
  const [bannerDismissedVersion, setBannerDismissedVersion] = useState<string>('');

  const prevCountsRef = useRef<Record<string, number>>({});
  const initializedRef = useRef<Record<string, boolean>>({});
  const supportOpenRef = useRef(supportOpen);
  supportOpenRef.current = supportOpen;

  // Keep saved tickets synced across same-tab submissions and other browser tabs
  useEffect(() => {
    const sync = () => setSavedTickets(getSavedClientTickets());
    window.addEventListener(SUPPORT_TICKETS_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(SUPPORT_TICKETS_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const idsKey = savedTickets.map((t) => t.id).join(',');

  // Live Firestore subscriptions for visitor's own ticket IDs (PII-free mirror)
  useEffect(() => {
    if (isAdmin || !idsKey) return;
    const ids = idsKey.split(',').filter(Boolean);

    const unsubs = ids.map((id) =>
      subscribeSupportReply(id, (docData, meta) => {
        const wasInit = initializedRef.current[id];
        if (!docData) {
          setReplyMap((prev) => {
            if (!(id in prev)) return prev;
            const next = {...prev};
            delete next[id];
            return next;
          });
          // Only prune from localStorage once confirmed missing on the server (or previously seen)
          if (wasInit || !meta?.fromCache) {
            delete prevCountsRef.current[id];
            delete initializedRef.current[id];
            removeSavedClientTicketLocal(id);
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('mr:support-reply-cleared', {detail: id}),
              );
            }
          }
          return;
        }

        const prevCount = prevCountsRef.current[id] ?? 0;
        prevCountsRef.current[id] = docData.replyCount;
        initializedRef.current[id] = true;

        setReplyMap((prev) => ({...prev, [id]: docData}));

        // Trigger soft notification chime when a brand-new reply arrives live
        if (wasInit && docData.replyCount > prevCount && docData.adminReply.trim()) {
          playSoftClientChime();
        }
      }),
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [isAdmin, idsKey]);

  const threads = useMemo<ClientSupportThread[]>(() => {
    return savedTickets.map((t) => {
      const live = replyMap[t.id];
      const replyCount = live?.replyCount ?? 0;
      const adminReply = live?.adminReply ?? '';
      const hasReply = Boolean(adminReply.trim());
      const unreadCount = hasReply ? Math.max(0, replyCount - (t.seenReplyCount || 0)) : 0;
      const updatedAtMs = live?.updatedAt?.toMillis?.() ?? t.createdAtMs;
      return {
        id: t.id,
        issueType: live?.issueType || t.issueType,
        message: t.message,
        createdAtMs: t.createdAtMs,
        status: live?.status || 'new',
        adminReply,
        replyCount,
        resolutionFeedback: live?.resolutionFeedback ?? 'pending',
        resolutionReplyCount: live?.resolutionReplyCount ?? 0,
        seenReplyCount: t.seenReplyCount || 0,
        unreadCount,
        updatedAtMs,
      };
    });
  }, [savedTickets, replyMap]);

  const unreadCount = useMemo(
    () => threads.reduce((sum, t) => sum + t.unreadCount, 0),
    [threads],
  );

  const latestUnreadThread = useMemo<ClientSupportThread | null>(() => {
    const unread = threads.filter((t) => t.unreadCount > 0 && t.adminReply.trim());
    if (unread.length === 0) return null;
    return unread.sort((a, b) => b.updatedAtMs - a.updatedAtMs)[0];
  }, [threads]);

  // Unique token per ticket reply count so dismissing banner hides current alert,
  // but a subsequent NEW reply immediately brings the top banner back!
  const currentAlertVersion = latestUnreadThread
    ? `${latestUnreadThread.id}:${latestUnreadThread.replyCount}`
    : '';
  const bannerDismissed = Boolean(
    currentAlertVersion && bannerDismissedVersion === currentAlertVersion,
  );

  const dismissBanner = useCallback(() => {
    if (currentAlertVersion) {
      setBannerDismissedVersion(currentAlertVersion);
    }
  }, [currentAlertVersion]);

  const markAllRepliesSeen = useCallback(() => {
    const counts: Record<string, number> = {};
    for (const t of threads) {
      if (t.adminReply.trim() && t.replyCount > 0) {
        counts[t.id] = t.replyCount;
      }
    }
    markAllTicketRepliesSeenLocal(counts);
  }, [threads]);

  const openSupportToReplies = useCallback(() => {
    setActiveView('replies');
    setSupportOpen(true);
    markAllRepliesSeen();
  }, [markAllRepliesSeen]);

  const removeThread = useCallback((ticketId: string) => {
    removeSavedClientTicketLocal(ticketId);
    setReplyMap((prev) => {
      const next = {...prev};
      delete next[ticketId];
      return next;
    });
  }, []);

  const clearResolvedThreads = useCallback((): number => {
    const resolvedIds = threads
      .filter((t) => isSupportThreadResolved(t))
      .map((t) => t.id);
    if (resolvedIds.length === 0) return 0;
    removeSavedClientTicketsLocal(resolvedIds);
    setReplyMap((prev) => {
      const next = {...prev};
      for (const id of resolvedIds) {
        delete next[id];
      }
      return next;
    });
    return resolvedIds.length;
  }, [threads]);

  const value = useMemo<SupportRepliesContextValue>(
    () => ({
      threads,
      unreadCount,
      latestUnreadThread,
      supportOpen,
      setSupportOpen,
      bannerDismissed,
      dismissBanner,
      openSupportToReplies,
      markAllRepliesSeen,
      removeThread,
      clearResolvedThreads,
      activeView,
      setActiveView,
    }),
    [
      threads,
      unreadCount,
      latestUnreadThread,
      supportOpen,
      bannerDismissed,
      dismissBanner,
      openSupportToReplies,
      markAllRepliesSeen,
      removeThread,
      clearResolvedThreads,
      activeView,
    ],
  );

  return (
    <SupportRepliesContext.Provider value={value}>
      {children}
    </SupportRepliesContext.Provider>
  );
};

export function useSupportReplies(): SupportRepliesContextValue {
  const ctx = useContext(SupportRepliesContext);
  if (!ctx) {
    throw new Error('useSupportReplies must be used within SupportRepliesProvider');
  }
  return ctx;
}

import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {LocalizedText} from '../data/portfolioData';
import {OperationType, db, handleFirestoreError} from './firebase';

export type SupportIssueType =
  | 'booking_payment'
  | 'pricing_services'
  | 'existing_project'
  | 'technical_issue'
  | 'other';

export type SupportTicketStatus = 'new' | 'in_progress' | 'resolved';

export type SupportResolutionFeedback = 'pending' | 'resolved' | 'not_resolved';

export interface SupportTicketInput {
  name: string;
  phone: string;
  issueType: SupportIssueType;
  message: string;
}

export interface SupportTicketDoc extends SupportTicketInput {
  id: string;
  status: SupportTicketStatus;
  adminReply?: string;
  replyCount?: number;
  resolutionFeedback?: SupportResolutionFeedback;
  resolutionReplyCount?: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SupportReplyDoc {
  id: string;
  issueType: SupportIssueType;
  status: SupportTicketStatus;
  adminReply: string;
  replyCount: number;
  resolutionFeedback: SupportResolutionFeedback;
  resolutionReplyCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SavedClientTicket {
  id: string;
  issueType: SupportIssueType;
  message: string;
  createdAtMs: number;
  seenReplyCount: number;
}

const SAVED_TICKETS_KEY = 'mr_support_tickets_v1';
const MAX_SAVED_TICKETS = 5;
export const SUPPORT_TICKETS_EVENT = 'mr:support-tickets-changed';

export const ISSUE_TYPE_LABELS: Record<SupportIssueType, LocalizedText> = {
  booking_payment: {ar: 'حجز باقة أو مشكلة دفع', en: 'Booking or Payment'},
  pricing_services: {ar: 'استفسار عن الأسعار والخدمات', en: 'Pricing & Services'},
  existing_project: {ar: 'متابعة مشروع حالي', en: 'Existing Project'},
  technical_issue: {ar: 'مشكلة تقنية في الموقع', en: 'Technical Issue'},
  other: {ar: 'موضوع آخر', en: 'Other'},
};

export const SUPPORT_STATUS_META: Record<
  SupportTicketStatus,
  {ar: string; en: string; classes: string}
> = {
  new: {
    ar: 'جديد',
    en: 'New',
    classes: 'border-[#22D3EE]/45 bg-[#22D3EE]/12 text-[#22D3EE]',
  },
  in_progress: {
    ar: 'قيد المتابعة',
    en: 'In Progress',
    classes: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
  },
  resolved: {
    ar: 'تم الحل',
    en: 'Resolved',
    classes: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
  },
};

function notifyTicketsChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SUPPORT_TICKETS_EVENT));
  }
}

export function getSavedClientTickets(): SavedClientTicket[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_TICKETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedClientTicket =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          /^[a-zA-Z0-9_-]+$/.test(item.id) &&
          typeof item.message === 'string',
      )
      .slice(0, MAX_SAVED_TICKETS);
  } catch {
    return [];
  }
}

function writeSavedClientTickets(list: SavedClientTicket[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SAVED_TICKETS_KEY,
      JSON.stringify(list.slice(0, MAX_SAVED_TICKETS)),
    );
  } catch {
    // Ignore storage quota errors
  }
  notifyTicketsChanged();
}

export function saveClientTicketLocal(ticket: SavedClientTicket): void {
  const existing = getSavedClientTickets().filter((t) => t.id !== ticket.id);
  writeSavedClientTickets([ticket, ...existing].slice(0, MAX_SAVED_TICKETS));
}

export function markTicketReplySeenLocal(ticketId: string, replyCount: number): void {
  const existing = getSavedClientTickets();
  let changed = false;
  const next = existing.map((t) => {
    if (t.id === ticketId && replyCount > (t.seenReplyCount || 0)) {
      changed = true;
      return {...t, seenReplyCount: replyCount};
    }
    return t;
  });
  if (changed) {
    writeSavedClientTickets(next);
  }
}

export function markAllTicketRepliesSeenLocal(counts: Record<string, number>): void {
  const existing = getSavedClientTickets();
  let changed = false;
  const next = existing.map((t) => {
    const latest = counts[t.id] ?? 0;
    if (latest > (t.seenReplyCount || 0)) {
      changed = true;
      return {...t, seenReplyCount: latest};
    }
    return t;
  });
  if (changed) {
    writeSavedClientTickets(next);
  }
}

export function removeSavedClientTicketLocal(ticketId: string): void {
  const existing = getSavedClientTickets();
  const next = existing.filter((t) => t.id !== ticketId);
  if (next.length !== existing.length) {
    writeSavedClientTickets(next);
  }
}

export function removeSavedClientTicketsLocal(ticketIds: string[]): void {
  if (ticketIds.length === 0) return;
  const toRemove = new Set(ticketIds);
  const existing = getSavedClientTickets();
  const next = existing.filter((t) => !toRemove.has(t.id));
  if (next.length !== existing.length) {
    writeSavedClientTickets(next);
  }
}

export async function submitSupportTicket(input: SupportTicketInput): Promise<string> {
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 8);
  const ticketId = `sup-${Date.now()}-${rand}`;
  const path = `supportTickets/${ticketId}`;
  const trimmedMessage = input.message.trim().slice(0, 1200);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'supportTickets', ticketId), {
      name: input.name.trim().slice(0, 120),
      phone: input.phone.trim().slice(0, 30),
      issueType: input.issueType,
      message: trimmedMessage,
      status: 'new',
      adminReply: '',
      replyCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'supportReplies', ticketId), {
      issueType: input.issueType,
      status: 'new',
      adminReply: '',
      replyCount: 0,
      resolutionFeedback: 'pending',
      resolutionReplyCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    saveClientTicketLocal({
      id: ticketId,
      issueType: input.issueType,
      message: trimmedMessage,
      createdAtMs: Date.now(),
      seenReplyCount: 0,
    });

    return ticketId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeSupportReply(
  ticketId: string,
  onUpdate: (reply: SupportReplyDoc | null, meta?: {fromCache: boolean}) => void,
): Unsubscribe {
  const ref = doc(db, 'supportReplies', ticketId);
  return onSnapshot(
    ref,
    (snap) => {
      const meta = {fromCache: snap.metadata.fromCache};
      if (!snap.exists()) {
        onUpdate(null, meta);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const rawFeedback = data.resolutionFeedback;
      const resolutionFeedback: SupportResolutionFeedback =
        rawFeedback === 'resolved' || rawFeedback === 'not_resolved'
          ? rawFeedback
          : 'pending';
      onUpdate(
        {
          id: snap.id,
          issueType: (data.issueType as SupportIssueType) || 'other',
          status: (data.status as SupportTicketStatus) || 'new',
          adminReply: typeof data.adminReply === 'string' ? data.adminReply : '',
          replyCount: typeof data.replyCount === 'number' ? data.replyCount : 0,
          resolutionFeedback,
          resolutionReplyCount:
            typeof data.resolutionReplyCount === 'number' ? data.resolutionReplyCount : 0,
          createdAt: (data.createdAt as Timestamp) ?? null,
          updatedAt: (data.updatedAt as Timestamp) ?? null,
        },
        meta,
      );
    },
    () => {
      // Quietly ignore transient network/permission errors on client mirror
    },
  );
}

export async function submitSupportResolutionFeedback(
  ticketId: string,
  replyCount: number,
  feedback: 'resolved' | 'not_resolved',
): Promise<SupportTicketStatus> {
  const path = `supportReplies/${ticketId}`;
  const nextStatus: SupportTicketStatus =
    feedback === 'resolved' ? 'resolved' : 'in_progress';
  try {
    await updateDoc(doc(db, 'supportReplies', ticketId), {
      resolutionFeedback: feedback,
      resolutionReplyCount: replyCount,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    return nextStatus;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchSupportTicketsAdmin(): Promise<SupportTicketDoc[]> {
  const path = 'supportTickets';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    const tickets: SupportTicketDoc[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        name: String(data.name || ''),
        phone: String(data.phone || ''),
        issueType: (data.issueType as SupportIssueType) || 'other',
        message: String(data.message || ''),
        status: (data.status as SupportTicketStatus) || 'new',
        adminReply: typeof data.adminReply === 'string' ? data.adminReply : '',
        replyCount: typeof data.replyCount === 'number' ? data.replyCount : 0,
        resolutionFeedback: 'pending',
        resolutionReplyCount: 0,
        createdAt: (data.createdAt as Timestamp) ?? null,
        updatedAt: (data.updatedAt as Timestamp) ?? null,
      };
    });

    const repliedTickets = tickets.filter((t) => Boolean(t.adminReply?.trim()));
    if (repliedTickets.length > 0) {
      const mirrorResults = await Promise.allSettled(
        repliedTickets.map(async (t) => {
          const replySnap = await getDoc(doc(db, 'supportReplies', t.id));
          return {id: t.id, data: replySnap.exists() ? (replySnap.data() as Record<string, unknown>) : null};
        }),
      );
      const mirrorMap = new Map<string, Record<string, unknown>>();
      for (const res of mirrorResults) {
        if (res.status === 'fulfilled' && res.value.data) {
          mirrorMap.set(res.value.id, res.value.data);
        }
      }
      return tickets.map((t) => {
        const mirror = mirrorMap.get(t.id);
        if (!mirror) return t;
        const rawFeedback = mirror.resolutionFeedback;
        const resolutionFeedback: SupportResolutionFeedback =
          rawFeedback === 'resolved' || rawFeedback === 'not_resolved'
            ? rawFeedback
            : 'pending';
        const resolutionReplyCount =
          typeof mirror.resolutionReplyCount === 'number' ? mirror.resolutionReplyCount : 0;
        const mirrorStatus = mirror.status as SupportTicketStatus | undefined;
        const hasCurrentAnswer =
          (t.replyCount || 0) > 0 &&
          resolutionReplyCount === t.replyCount &&
          (resolutionFeedback === 'resolved' || resolutionFeedback === 'not_resolved');
        return {
          ...t,
          resolutionFeedback,
          resolutionReplyCount,
          status:
            hasCurrentAnswer &&
            (mirrorStatus === 'resolved' || mirrorStatus === 'in_progress')
              ? mirrorStatus
              : t.status,
        };
      });
    }

    return tickets;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function replyToSupportTicketAdmin(
  ticket: Pick<SupportTicketDoc, 'id' | 'issueType' | 'replyCount'>,
  replyText: string,
  status: SupportTicketStatus,
): Promise<{
  adminReply: string;
  replyCount: number;
  status: SupportTicketStatus;
  resolutionFeedback: SupportResolutionFeedback;
  resolutionReplyCount: number;
}> {
  const cleanReply = replyText.trim().slice(0, 1500);
  const nextCount = Math.min(500, (ticket.replyCount || 0) + 1);
  const path = `supportTickets/${ticket.id}`;

  try {
    const replyRef = doc(db, 'supportReplies', ticket.id);
    const replySnap = await getDoc(replyRef);

    const batch = writeBatch(db);
    batch.update(doc(db, 'supportTickets', ticket.id), {
      adminReply: cleanReply,
      replyCount: nextCount,
      status,
      updatedAt: serverTimestamp(),
    });

    if (replySnap.exists()) {
      batch.update(replyRef, {
        adminReply: cleanReply,
        replyCount: nextCount,
        status,
        resolutionFeedback: 'pending',
        resolutionReplyCount: nextCount,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(replyRef, {
        issueType: ticket.issueType,
        status,
        adminReply: cleanReply,
        replyCount: nextCount,
        resolutionFeedback: 'pending',
        resolutionReplyCount: nextCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return {
      adminReply: cleanReply,
      replyCount: nextCount,
      status,
      resolutionFeedback: 'pending',
      resolutionReplyCount: nextCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSupportTicketStatusAdmin(
  ticketId: string,
  status: SupportTicketStatus,
): Promise<void> {
  const path = `supportTickets/${ticketId}`;
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), {
      status,
      updatedAt: serverTimestamp(),
    });
    const replyRef = doc(db, 'supportReplies', ticketId);
    const replySnap = await getDoc(replyRef);
    if (replySnap.exists()) {
      await updateDoc(replyRef, {
        status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSupportTicketAdmin(ticketId: string): Promise<void> {
  const path = `supportTickets/${ticketId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'supportTickets', ticketId));
    batch.delete(doc(db, 'supportReplies', ticketId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

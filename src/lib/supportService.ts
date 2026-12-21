import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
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

export interface SupportTicketInput {
  name: string;
  phone: string;
  issueType: SupportIssueType;
  message: string;
}

export interface SupportTicketDoc extends SupportTicketInput {
  id: string;
  status: SupportTicketStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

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

export async function submitSupportTicket(input: SupportTicketInput): Promise<string> {
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 7);
  const ticketId = `sup-${Date.now()}-${rand}`;
  const path = `supportTickets/${ticketId}`;

  try {
    await setDoc(doc(db, 'supportTickets', ticketId), {
      name: input.name.trim().slice(0, 120),
      phone: input.phone.trim().slice(0, 30),
      issueType: input.issueType,
      message: input.message.trim().slice(0, 1200),
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ticketId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchSupportTicketsAdmin(): Promise<SupportTicketDoc[]> {
  const path = 'supportTickets';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        name: String(data.name || ''),
        phone: String(data.phone || ''),
        issueType: (data.issueType as SupportIssueType) || 'other',
        message: String(data.message || ''),
        status: (data.status as SupportTicketStatus) || 'new',
        createdAt: (data.createdAt as Timestamp) ?? null,
        updatedAt: (data.updatedAt as Timestamp) ?? null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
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
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSupportTicketAdmin(ticketId: string): Promise<void> {
  const path = `supportTickets/${ticketId}`;
  try {
    await deleteDoc(doc(db, 'supportTickets', ticketId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

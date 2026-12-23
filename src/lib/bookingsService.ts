import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {OperationType, db, handleFirestoreError} from './firebase';

export type BookingTopic =
  | 'new_website'
  | 'restaurant_menu'
  | 'dashboard'
  | 'ecommerce'
  | 'redesign'
  | 'consultation';

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface BookingInput {
  name: string;
  phone: string;
  date: string; // YYYY-MM-DD
  timeSlot: string;
  topic: BookingTopic;
  notes: string;
  clientUid?: string;
  clientEmail?: string;
}

export interface BookingDoc extends BookingInput {
  id: string;
  status: BookingStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const BOOKING_TIME_SLOTS = [
  '12:00 PM',
  '01:30 PM',
  '03:00 PM',
  '04:30 PM',
  '06:00 PM',
  '07:30 PM',
  '09:00 PM',
  '10:00 PM',
];

export const BOOKING_TOPIC_LABELS: Record<BookingTopic, {ar: string; en: string}> = {
  new_website: {ar: 'إنشاء موقع جديد', en: 'New Website'},
  restaurant_menu: {ar: 'منيو وموقع مطعم', en: 'Restaurant Menu & Site'},
  dashboard: {ar: 'لوحة تحكم / نظام إدارة', en: 'Dashboard / Admin System'},
  ecommerce: {ar: 'متجر إلكتروني', en: 'E-Commerce Store'},
  redesign: {ar: 'تطوير موقع حالي', en: 'Website Redesign'},
  consultation: {ar: 'استشارة تقنية سريعة', en: 'Quick Consultation'},
};

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  {ar: string; en: string; className: string}
> = {
  pending: {
    ar: 'قيد المراجعة',
    en: 'Pending',
    className: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
  },
  confirmed: {
    ar: 'مؤكد',
    en: 'Confirmed',
    className: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  completed: {
    ar: 'مكتمل',
    en: 'Completed',
    className: 'border-[#6366F1]/40 bg-[#6366F1]/15 text-[#A5B4FC]',
  },
  cancelled: {
    ar: 'ملغي',
    en: 'Cancelled',
    className: 'border-red-500/35 bg-red-950/30 text-red-300',
  },
};

function mapBookingDoc(id: string, data: Record<string, unknown>): BookingDoc {
  return {
    id,
    name: String(data.name || ''),
    phone: String(data.phone || ''),
    date: String(data.date || ''),
    timeSlot: String(data.timeSlot || ''),
    topic: (data.topic as BookingTopic) || 'consultation',
    notes: String(data.notes || ''),
    clientUid: data.clientUid ? String(data.clientUid) : undefined,
    clientEmail: data.clientEmail ? String(data.clientEmail) : undefined,
    status: (data.status as BookingStatus) || 'pending',
    createdAt: (data.createdAt as Timestamp) ?? null,
    updatedAt: (data.updatedAt as Timestamp) ?? null,
  };
}

export async function submitBooking(input: BookingInput): Promise<string> {
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 7);
  const id = `bk-${Date.now()}-${rand}`;
  const path = `bookings/${id}`;
  try {
    const payload: Record<string, unknown> = {
      name: input.name.trim().slice(0, 120),
      phone: input.phone.trim().slice(0, 30),
      date: input.date.trim().slice(0, 10),
      timeSlot: input.timeSlot.trim().slice(0, 20),
      topic: input.topic,
      notes: input.notes.trim().slice(0, 800),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.clientUid && input.clientUid.trim()) {
      payload.clientUid = input.clientUid.trim().slice(0, 128);
    }
    if (input.clientEmail && input.clientEmail.trim()) {
      payload.clientEmail = input.clientEmail.trim().slice(0, 180);
    }
    await setDoc(doc(db, 'bookings', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchClientBookings(uid: string): Promise<BookingDoc[]> {
  if (!uid.trim()) return [];
  const path = 'bookings';
  try {
    const q = query(collection(db, path), where('clientUid', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapBookingDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeClientBookings(
  uid: string,
  onUpdate: (bookings: BookingDoc[]) => void,
): () => void {
  if (!uid.trim()) return () => {};
  const q = query(collection(db, 'bookings'), where('clientUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapBookingDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onUpdate(list);
    },
    () => {
      // Quietly handle transient snapshot errors on client view
    },
  );
}

export async function fetchBookingsAdmin(): Promise<BookingDoc[]> {
  const path = 'bookings';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapBookingDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateBookingStatusAdmin(
  bookingId: string,
  status: BookingStatus,
): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBookingAdmin(bookingId: string): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await deleteDoc(doc(db, 'bookings', bookingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

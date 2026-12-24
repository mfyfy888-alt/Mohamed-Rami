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

export type CustomRequestStatus =
  | 'new'
  | 'contacted'
  | 'approved'
  | 'in_progress'
  | 'closed';

export interface CustomRequestInput {
  name: string;
  phone: string;
  projectType: string;
  budgetEstimate: string;
  addons: string[];
  details: string;
  clientUid?: string;
  clientEmail?: string;
}

export interface CustomRequestDoc extends CustomRequestInput {
  id: string;
  status: CustomRequestStatus;
  approvedAmount?: string;
  adminNote?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const CUSTOM_REQUEST_STATUS_META: Record<
  CustomRequestStatus,
  {ar: string; en: string; classes: string}
> = {
  new: {
    ar: 'قيد المراجعة',
    en: 'Pending Review',
    classes: 'border-[#22D3EE]/45 bg-[#22D3EE]/12 text-[#22D3EE]',
  },
  contacted: {
    ar: 'تم التواصل',
    en: 'Contacted',
    classes: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
  },
  approved: {
    ar: 'تمت الموافقة — جاهز للدفع',
    en: 'Approved — Ready to Pay',
    classes: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
  },
  in_progress: {
    ar: 'قيد التنفيذ',
    en: 'In Progress',
    classes: 'border-[#6366F1]/45 bg-[#6366F1]/15 text-[#A5B4FC]',
  },
  closed: {
    ar: 'مكتمل / مغلق',
    en: 'Closed',
    classes: 'border-slate-500/40 bg-slate-500/12 text-slate-300',
  },
};

function mapCustomRequestDoc(id: string, data: Record<string, unknown>): CustomRequestDoc {
  return {
    id,
    name: String(data.name || ''),
    phone: String(data.phone || ''),
    projectType: String(data.projectType || ''),
    budgetEstimate: String(data.budgetEstimate || ''),
    addons: Array.isArray(data.addons) ? data.addons.map((a) => String(a)) : [],
    details: String(data.details || ''),
    clientUid: data.clientUid ? String(data.clientUid) : undefined,
    clientEmail: data.clientEmail ? String(data.clientEmail) : undefined,
    approvedAmount: data.approvedAmount ? String(data.approvedAmount) : '',
    adminNote: data.adminNote ? String(data.adminNote) : '',
    status: (data.status as CustomRequestStatus) || 'new',
    createdAt: (data.createdAt as Timestamp) ?? null,
    updatedAt: (data.updatedAt as Timestamp) ?? null,
  };
}

export async function submitCustomRequest(input: CustomRequestInput): Promise<string> {
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 7);
  const id = `req-${Date.now()}-${rand}`;
  const path = `customRequests/${id}`;

  const cleanAddons = input.addons
    .map((a) => a.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 12);

  const payload: Record<string, unknown> = {
    name: input.name.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 30),
    projectType: input.projectType.trim().slice(0, 100),
    budgetEstimate: input.budgetEstimate.trim().slice(0, 100),
    addons: cleanAddons,
    details: input.details.trim().slice(0, 1500),
    status: 'new',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.clientUid) {
    payload.clientUid = input.clientUid.slice(0, 128);
  }
  if (input.clientEmail) {
    payload.clientEmail = input.clientEmail.trim().slice(0, 180);
  }

  try {
    await setDoc(doc(db, 'customRequests', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeClientCustomRequests(
  clientUid: string,
  onData: (items: CustomRequestDoc[]) => void,
): () => void {
  const q = query(
    collection(db, 'customRequests'),
    where('clientUid', '==', clientUid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapCustomRequestDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(list);
    },
    () => {
      onData([]);
    },
  );
}

export async function fetchCustomRequestsAdmin(): Promise<CustomRequestDoc[]> {
  const path = 'customRequests';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapCustomRequestDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateCustomRequestStatusAdmin(
  id: string,
  status: CustomRequestStatus,
  extras?: {approvedAmount?: string; adminNote?: string},
): Promise<void> {
  const path = `customRequests/${id}`;
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (extras?.approvedAmount !== undefined) {
    payload.approvedAmount = extras.approvedAmount.trim().slice(0, 80);
  }
  if (extras?.adminNote !== undefined) {
    payload.adminNote = extras.adminNote.trim().slice(0, 500);
  }
  try {
    await updateDoc(doc(db, 'customRequests', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomRequestAdmin(id: string): Promise<void> {
  const path = `customRequests/${id}`;
  try {
    await deleteDoc(doc(db, 'customRequests', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

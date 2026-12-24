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
import {sendClientNotification} from './notificationsService';

export type MaintenanceRequestType =
  | 'modification'
  | 'bug_fix'
  | 'new_feature'
  | 'monthly_plan';

export type MaintenanceUrgency = 'normal' | 'urgent';

export type MaintenanceStatus =
  | 'new'
  | 'reviewing'
  | 'approved'
  | 'in_progress'
  | 'completed'
  | 'closed';

export interface MaintenanceRequestInput {
  clientUid: string;
  clientEmail?: string;
  clientName: string;
  clientPhone?: string;
  orderId: string;
  projectName: string;
  requestType: MaintenanceRequestType;
  title: string;
  details: string;
  urgency: MaintenanceUrgency;
}

export interface MaintenanceRequestDoc extends MaintenanceRequestInput {
  id: string;
  clientEmail: string;
  clientPhone: string;
  status: MaintenanceStatus;
  quotedAmount: string;
  adminNote: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const MAINTENANCE_TYPE_META: Record<
  MaintenanceRequestType,
  {ar: string; en: string; descAr: string; descEn: string}
> = {
  modification: {
    ar: 'تعديل أو تحسين',
    en: 'Modification',
    descAr: 'تعديل نصوص أو تصميم أو سلوك موجود.',
    descEn: 'Adjust existing layout, copy, or behavior.',
  },
  bug_fix: {
    ar: 'إصلاح عطل',
    en: 'Bug Fix',
    descAr: 'مشكلة ظهرت وتحتاج معالجة سريعة.',
    descEn: 'Fix an unexpected issue in your project.',
  },
  new_feature: {
    ar: 'إضافة ميزة جديدة',
    en: 'New Feature',
    descAr: 'شاشة جديدة أو ربط أو تقرير إضافي.',
    descEn: 'Add a new module, integration, or report.',
  },
  monthly_plan: {
    ar: 'باقة صيانة شهرية',
    en: 'Monthly Care Plan',
    descAr: 'متابعة مستمرة، نسخ احتياطي، ودعم شهري.',
    descEn: 'Ongoing monitoring, backups, and monthly support.',
  },
};

export const MAINTENANCE_STATUS_META: Record<
  MaintenanceStatus,
  {ar: string; en: string; classes: string}
> = {
  new: {
    ar: 'تم الاستلام',
    en: 'Received',
    classes: 'border-[#22D3EE]/40 bg-[#22D3EE]/12 text-[#22D3EE]',
  },
  reviewing: {
    ar: 'قيد المراجعة',
    en: 'Reviewing',
    classes: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
  },
  approved: {
    ar: 'تمت الموافقة — جاهز للدفع',
    en: 'Approved — Ready to Pay',
    classes: 'border-emerald-500/45 bg-emerald-500/14 text-emerald-300',
  },
  in_progress: {
    ar: 'جاري التنفيذ',
    en: 'In Progress',
    classes: 'border-[#6366F1]/45 bg-[#6366F1]/14 text-[#A5B4FC]',
  },
  completed: {
    ar: 'مكتمل وتم التسليم',
    en: 'Completed',
    classes: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
  },
  closed: {
    ar: 'مغلق',
    en: 'Closed',
    classes: 'border-slate-500/40 bg-slate-500/12 text-slate-300',
  },
};

function mapMaintenanceDoc(
  id: string,
  data: Record<string, unknown>,
): MaintenanceRequestDoc {
  return {
    id,
    clientUid: String(data.clientUid || ''),
    clientEmail: String(data.clientEmail || ''),
    clientName: String(data.clientName || ''),
    clientPhone: String(data.clientPhone || ''),
    orderId: String(data.orderId || ''),
    projectName: String(data.projectName || ''),
    requestType: (data.requestType as MaintenanceRequestType) || 'modification',
    title: String(data.title || ''),
    details: String(data.details || ''),
    urgency: (data.urgency as MaintenanceUrgency) || 'normal',
    status: (data.status as MaintenanceStatus) || 'new',
    quotedAmount: String(data.quotedAmount || ''),
    adminNote: String(data.adminNote || ''),
    createdAt: (data.createdAt as Timestamp) ?? null,
    updatedAt: (data.updatedAt as Timestamp) ?? null,
  };
}

export async function submitMaintenanceRequest(
  input: MaintenanceRequestInput,
): Promise<string> {
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 7);
  const id = `mnt-${Date.now()}-${rand}`;
  const path = `maintenanceRequests/${id}`;

  try {
    await setDoc(doc(db, 'maintenanceRequests', id), {
      clientUid: input.clientUid.slice(0, 128),
      clientEmail: (input.clientEmail || '').trim().slice(0, 180),
      clientName: input.clientName.trim().slice(0, 120),
      clientPhone: (input.clientPhone || '').trim().slice(0, 30),
      orderId: input.orderId.trim().slice(0, 100),
      projectName: input.projectName.trim().slice(0, 160),
      requestType: input.requestType,
      title: input.title.trim().slice(0, 140),
      details: input.details.trim().slice(0, 1500),
      urgency: input.urgency,
      status: 'new',
      quotedAmount: '',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeClientMaintenanceRequests(
  clientUid: string,
  onData: (items: MaintenanceRequestDoc[]) => void,
): () => void {
  const q = query(
    collection(db, 'maintenanceRequests'),
    where('clientUid', '==', clientUid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapMaintenanceDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(list);
    },
    () => {
      onData([]);
    },
  );
}

export async function fetchMaintenanceRequestsAdmin(): Promise<MaintenanceRequestDoc[]> {
  const path = 'maintenanceRequests';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapMaintenanceDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateMaintenanceRequestAdmin(
  req: MaintenanceRequestDoc,
  status: MaintenanceStatus,
  extras?: {quotedAmount?: string; adminNote?: string},
): Promise<void> {
  const path = `maintenanceRequests/${req.id}`;
  const quotedAmount = (extras?.quotedAmount ?? req.quotedAmount).trim().slice(0, 80);
  const adminNote = (extras?.adminNote ?? req.adminNote).trim().slice(0, 500);

  try {
    await updateDoc(doc(db, 'maintenanceRequests', req.id), {
      status,
      quotedAmount,
      adminNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  const meta = MAINTENANCE_STATUS_META[status];
  await sendClientNotification({
    clientUid: req.clientUid,
    type: 'maintenance_updated',
    title: {
      ar:
        status === 'approved'
          ? `تمت الموافقة على طلب الصيانة: ${req.title.slice(0, 60)}`
          : `تحديث طلب الصيانة: ${meta.ar}`,
      en:
        status === 'approved'
          ? `Maintenance Approved: ${req.title.slice(0, 60)}`
          : `Maintenance Update: ${meta.en}`,
    },
    body: {
      ar:
        status === 'approved'
          ? `تم تسعير طلبك${quotedAmount ? ` بمبلغ ${quotedAmount}` : ''}. ادخل بوابة العميل لإتمام الدفع وبدء التنفيذ.`
          : adminNote || `تغيّرت حالة طلبك "${req.title}" إلى «${meta.ar}».`,
      en:
        status === 'approved'
          ? `Your request is approved${quotedAmount ? ` at ${quotedAmount}` : ''}. Open your portal to proceed to payment.`
          : adminNote || `Your request "${req.title}" is now "${meta.en}".`,
    },
    linkPath: '/portal',
    refId: req.id,
  });
}

export async function deleteMaintenanceRequestAdmin(id: string): Promise<void> {
  const path = `maintenanceRequests/${id}`;
  try {
    await deleteDoc(doc(db, 'maintenanceRequests', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

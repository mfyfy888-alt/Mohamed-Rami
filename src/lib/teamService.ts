import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import type {User} from 'firebase/auth';
import {db, isPermissionDeniedError} from './firebase';

export type TeamRole = 'owner' | 'manager' | 'support' | 'developer';
export type AssignableRole = Exclude<TeamRole, 'owner'>;

export type AdminTabKey =
  | 'projects'
  | 'payments'
  | 'whatsapp'
  | 'support'
  | 'customRequests'
  | 'maintenance'
  | 'bookings'
  | 'promoCodes'
  | 'analytics'
  | 'testimonials'
  | 'users'
  | 'settings'
  | 'team';

export interface TeamMemberDoc {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: AssignableRole;
  active: boolean;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TeamLogDoc {
  id: string;
  actorEmail: string;
  actorName: string;
  actorRole: TeamRole;
  action: string;
  target: string;
  createdAt?: Timestamp;
}

export interface TeamActor {
  email: string;
  name: string;
  role: TeamRole;
}

export interface ResolvedTeamAccess {
  authorized: boolean;
  inactive?: boolean;
  actor?: TeamActor;
}

export interface RoleMeta {
  ar: string;
  en: string;
  shortAr: string;
  shortEn: string;
  descriptionAr: string;
  descriptionEn: string;
  badgeClass: string;
  allowedTabs: AdminTabKey[];
  canManagePaymentConfig: boolean;
  canVerifyPayments: boolean;
  canUpdateDelivery: boolean;
  canDeleteProjects: boolean;
  canDeleteClients: boolean;
  canResetData: boolean;
}

export const ROLE_META: Record<TeamRole, RoleMeta> = {
  owner: {
    ar: 'المالك (صلاحية كاملة)',
    en: 'Owner (Full Access)',
    shortAr: 'المالك',
    shortEn: 'Owner',
    descriptionAr: 'تحكم كامل في الموقع، الفريق، أرقام الدفع، واتساب، الأسعار، والإحصائيات.',
    descriptionEn: 'Full control over site, team, payment numbers, WhatsApp, pricing, and analytics.',
    badgeClass: 'border-[#22D3EE]/50 bg-[#22D3EE]/12 text-[#22D3EE]',
    allowedTabs: [
      'projects',
      'payments',
      'whatsapp',
      'support',
      'customRequests',
      'maintenance',
      'bookings',
      'promoCodes',
      'analytics',
      'testimonials',
      'users',
      'settings',
      'team',
    ],
    canManagePaymentConfig: true,
    canVerifyPayments: true,
    canUpdateDelivery: true,
    canDeleteProjects: true,
    canDeleteClients: true,
    canResetData: true,
  },
  manager: {
    ar: 'مدير مشاريع ومبيعات',
    en: 'Project Manager',
    shortAr: 'مدير مشاريع',
    shortEn: 'Manager',
    descriptionAr: 'كل أزرار المدير داخل: المشاريع، طلبات الدفع، الدعم، الطلبات المخصصة، الحجوزات، التقييمات، والعملاء — بدون تعديل أرقام الدفع أو إعدادات الموقع.',
    descriptionEn: 'Full manager actions inside projects, orders, support, custom requests, bookings, testimonials, and clients — cannot alter payment numbers or site settings.',
    badgeClass: 'border-[#6366F1]/50 bg-[#6366F1]/15 text-[#A5B4FC]',
    allowedTabs: [
      'projects',
      'payments',
      'support',
      'customRequests',
      'maintenance',
      'bookings',
      'testimonials',
      'users',
    ],
    canManagePaymentConfig: false,
    canVerifyPayments: true,
    canUpdateDelivery: true,
    canDeleteProjects: true,
    canDeleteClients: true,
    canResetData: false,
  },
  support: {
    ar: 'دعم فني ومتابعة عملاء',
    en: 'Support & Client Care',
    shortAr: 'دعم فني',
    shortEn: 'Support',
    descriptionAr: 'كل أزرار المدير داخل أقسامه فقط: الدعم الفني، حجوزات المكالمات، الطلبات المخصصة، وطلبات الدفع (قبول/رفض/تسليم/حذف) — بدون أرقام الدفع أو الإعدادات.',
    descriptionEn: 'Full manager actions inside its sections only: support, bookings, custom requests, and payment orders (verify/reject/deliver/delete) — no payment config or site settings.',
    badgeClass: 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300',
    allowedTabs: ['support', 'bookings', 'customRequests', 'maintenance', 'payments'],
    canManagePaymentConfig: false,
    canVerifyPayments: true,
    canUpdateDelivery: true,
    canDeleteProjects: false,
    canDeleteClients: false,
    canResetData: false,
  },
  developer: {
    ar: 'مطور / تنفيذ وتسليم',
    en: 'Developer / Builder',
    shortAr: 'مطور',
    shortEn: 'Developer',
    descriptionAr: 'كل أزرار المدير داخل أقسامه فقط: المشاريع (إضافة/تعديل/نشر/حذف) وطلبات الدفع (قبول/رفض/مراحل/تسليم/حذف) — بدون أرقام الدفع أو الإعدادات.',
    descriptionEn: 'Full manager actions inside its sections only: projects (create/edit/publish/delete) and payment orders (verify/reject/stage/deliver/delete) — no payment config or site settings.',
    badgeClass: 'border-amber-500/45 bg-amber-500/12 text-amber-300',
    allowedTabs: ['projects', 'payments'],
    canManagePaymentConfig: false,
    canVerifyPayments: true,
    canUpdateDelivery: true,
    canDeleteProjects: true,
    canDeleteClients: false,
    canResetData: false,
  },
};

export const ASSIGNABLE_ROLES: AssignableRole[] = ['manager', 'support', 'developer'];

export function normalizeEmailKey(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidTeamEmail(email: string): boolean {
  return /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(normalizeEmailKey(email));
}

function makeLogId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `log_${Date.now()}_${rand}`;
}

export async function resolveTeamAccess(user: User): Promise<ResolvedTeamAccess> {
  const emailLower = normalizeEmailKey(user.email || '');
  if (!emailLower) return {authorized: false};

  // 1) Owner probe: only the owner account is permitted to list /teamMembers
  try {
    await getDocs(query(collection(db, 'teamMembers'), limit(1)));
    return {
      authorized: true,
      actor: {
        email: emailLower,
        name: user.displayName?.trim() || 'Owner',
        role: 'owner',
      },
    };
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      throw err;
    }
  }

  // 2) Active team member lookup by verified lowercase email
  try {
    const snap = await getDoc(doc(db, 'teamMembers', emailLower));
    if (snap.exists()) {
      const data = snap.data() as Omit<TeamMemberDoc, 'id'>;
      if (!data.active) {
        return {authorized: false, inactive: true};
      }
      if (
        data.role === 'manager' ||
        data.role === 'support' ||
        data.role === 'developer'
      ) {
        return {
          authorized: true,
          actor: {
            email: emailLower,
            name: data.name || user.displayName?.trim() || emailLower,
            role: data.role,
          },
        };
      }
    }
  } catch {
    // Continue to legacy allowlist check
  }

  // 3) Legacy server-managed /admins/{uid} marker fallback
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (adminSnap.exists()) {
      return {
        authorized: true,
        actor: {
          email: emailLower,
          name: user.displayName?.trim() || emailLower,
          role: 'manager',
        },
      };
    }
  } catch {
    // Denied below
  }

  return {authorized: false};
}

export async function fetchTeamMembersAdmin(): Promise<TeamMemberDoc[]> {
  const snap = await getDocs(
    query(collection(db, 'teamMembers'), orderBy('createdAt', 'desc'), limit(50)),
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<TeamMemberDoc, 'id'>),
  }));
}

export async function addTeamMemberAdmin(input: {
  email: string;
  name: string;
  phone: string;
  role: AssignableRole;
  notes: string;
}): Promise<TeamMemberDoc> {
  const emailKey = normalizeEmailKey(input.email);
  if (!isValidTeamEmail(emailKey)) {
    throw new Error('INVALID_EMAIL');
  }
  const cleanName = input.name.trim().slice(0, 100);
  if (cleanName.length < 2) {
    throw new Error('INVALID_NAME');
  }
  const cleanPhone = input.phone.trim().slice(0, 30);
  const cleanNotes = input.notes.trim().slice(0, 240);

  const ref = doc(db, 'teamMembers', emailKey);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    await updateDoc(ref, {
      name: cleanName,
      phone: cleanPhone,
      role: input.role,
      active: true,
      notes: cleanNotes,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(ref, {
      email: emailKey,
      name: cleanName,
      phone: cleanPhone,
      role: input.role,
      active: true,
      notes: cleanNotes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  return {
    id: emailKey,
    email: emailKey,
    name: cleanName,
    phone: cleanPhone,
    role: input.role,
    active: true,
    notes: cleanNotes,
  };
}

export async function updateTeamMemberRoleAdmin(
  email: string,
  role: AssignableRole,
): Promise<void> {
  const emailKey = normalizeEmailKey(email);
  await updateDoc(doc(db, 'teamMembers', emailKey), {
    role,
    updatedAt: serverTimestamp(),
  });
}

export async function toggleTeamMemberActiveAdmin(
  email: string,
  active: boolean,
): Promise<void> {
  const emailKey = normalizeEmailKey(email);
  await updateDoc(doc(db, 'teamMembers', emailKey), {
    active,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTeamMemberAdmin(email: string): Promise<void> {
  const emailKey = normalizeEmailKey(email);
  await deleteDoc(doc(db, 'teamMembers', emailKey));
}

export async function logTeamAction(
  actor: TeamActor | null | undefined,
  action: string,
  target = '',
): Promise<void> {
  if (!actor || !isValidTeamEmail(actor.email)) return;
  try {
    const id = makeLogId();
    await setDoc(doc(db, 'teamLogs', id), {
      actorEmail: normalizeEmailKey(actor.email),
      actorName: actor.name.trim().slice(0, 120) || actor.email,
      actorRole: actor.role,
      action: action.trim().slice(0, 80),
      target: target.trim().slice(0, 180),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit trail
  }
}

export async function fetchTeamLogsAdmin(max = 40): Promise<TeamLogDoc[]> {
  const snap = await getDocs(
    query(collection(db, 'teamLogs'), orderBy('createdAt', 'desc'), limit(max)),
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<TeamLogDoc, 'id'>),
  }));
}

export async function clearTeamLogsAdmin(): Promise<number> {
  const snap = await getDocs(query(collection(db, 'teamLogs'), limit(100)));
  let deleted = 0;
  for (const d of snap.docs) {
    await deleteDoc(doc(db, 'teamLogs', d.id));
    deleted += 1;
  }
  return deleted;
}

import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  FAQ_ITEMS,
  PACKAGES,
  PROJECTS,
  SERVICES,
  SITE_CONFIG,
  type FaqItem,
  type LocalizedText,
  type PackageItem,
  type ProjectCategory,
  type ProjectGalleryItem,
  type ProjectItem,
  type ServiceItem,
  type TechKey,
} from '../data/portfolioData';
import {OperationType, db, handleFirestoreError} from './firebase';
import {cachedFetch, getCachedValue, invalidateCache} from './readCache';

const PROJECTS_CACHE_KEY = 'projects_published';
const SITE_SETTINGS_CACHE_KEY = 'settings_site';

export interface FirestoreProject extends ProjectItem {
  order: number;
  published: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ProjectDraftInput {
  slug: string;
  order: number;
  published: boolean;
  category: Exclude<ProjectCategory, 'all'>;
  year: string;
  name: LocalizedText;
  shortDescription: LocalizedText;
  role: LocalizedText;
  overview: LocalizedText;
  problem: LocalizedText;
  solution: LocalizedText;
  features: {ar: string[]; en: string[]};
  technologies: TechKey[];
  liveUrl: string;
  coverImage: string;
  coverAlt: LocalizedText;
  isCoverPlaceholder: boolean;
  demoVideoUrl: string;
  gallery: ProjectGalleryItem[];
}

export interface ContactSettings {
  whatsappNumberIntl: string;
  phoneDisplay: string;
  supportWhatsappNumberIntl?: string;
  supportPhoneDisplay?: string;
  facebookUrl: string;
  defaultWhatsappMessage: LocalizedText;
}

export interface SiteSettingsDoc {
  contact: ContactSettings;
  services: ServiceItem[];
  packages: PackageItem[];
  faq: FaqItem[];
  updatedAt?: Timestamp | null;
}

export const DEFAULT_SITE_SETTINGS: SiteSettingsDoc = {
  contact: {
    whatsappNumberIntl: SITE_CONFIG.contact.whatsappNumberIntl,
    phoneDisplay: SITE_CONFIG.contact.phoneDisplay,
    supportWhatsappNumberIntl: '',
    supportPhoneDisplay: '',
    facebookUrl: SITE_CONFIG.contact.facebookUrl,
    defaultWhatsappMessage: SITE_CONFIG.contact.defaultWhatsappMessage,
  },
  services: SERVICES,
  packages: PACKAGES,
  faq: FAQ_ITEMS,
};

export function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
}

function sanitizeSafeUrl(raw: string, maxLen: number): string {
  const value = raw.trim().slice(0, maxLen);
  if (!value) return '';
  if (value.startsWith('https://') || value.startsWith('http://')) return value;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  return '';
}

function normalizeProjectPayload(input: ProjectDraftInput) {
  const cleanSlug = sanitizeSlug(input.slug);
  const cleanYear = input.year.replace(/[^\d]/g, '').slice(0, 4) || String(new Date().getFullYear());

  const cleanGallery = input.gallery
    .slice(0, 15)
    .filter((item) => item.src && item.src.trim().length > 0)
    .map((item) => {
      const cleaned: ProjectGalleryItem = {
        src: sanitizeSafeUrl(item.src, 1000),
        alt: {
          ar: item.alt.ar.trim().slice(0, 250),
          en: item.alt.en.trim().slice(0, 250),
        },
        caption: {
          ar: (item.caption?.ar || '').trim().slice(0, 250),
          en: (item.caption?.en || '').trim().slice(0, 250),
        },
        isPlaceholder: Boolean(item.isPlaceholder),
      };
      return cleaned;
    });

  return {
    slug: cleanSlug,
    order: Math.max(0, Math.min(10000, Math.round(Number(input.order) || 0))),
    published: Boolean(input.published),
    category: input.category,
    year: cleanYear.padStart(4, '0'),
    name: {
      ar: input.name.ar.trim().slice(0, 120),
      en: input.name.en.trim().slice(0, 120),
    },
    shortDescription: {
      ar: input.shortDescription.ar.trim().slice(0, 400),
      en: input.shortDescription.en.trim().slice(0, 400),
    },
    role: {
      ar: input.role.ar.trim().slice(0, 160),
      en: input.role.en.trim().slice(0, 160),
    },
    overview: {
      ar: input.overview.ar.trim().slice(0, 2500),
      en: input.overview.en.trim().slice(0, 2500),
    },
    problem: {
      ar: input.problem.ar.trim().slice(0, 2000),
      en: input.problem.en.trim().slice(0, 2000),
    },
    solution: {
      ar: input.solution.ar.trim().slice(0, 2000),
      en: input.solution.en.trim().slice(0, 2000),
    },
    features: {
      ar: input.features.ar
        .map((f) => f.trim().slice(0, 240))
        .filter(Boolean)
        .slice(0, 25),
      en: input.features.en
        .map((f) => f.trim().slice(0, 240))
        .filter(Boolean)
        .slice(0, 25),
    },
    technologies: Array.from(new Set(input.technologies)).slice(0, 20),
    liveUrl: sanitizeSafeUrl(input.liveUrl, 500),
    coverImage: sanitizeSafeUrl(input.coverImage, 1000),
    coverAlt: {
      ar: input.coverAlt.ar.trim().slice(0, 250),
      en: input.coverAlt.en.trim().slice(0, 250),
    },
    isCoverPlaceholder: Boolean(input.isCoverPlaceholder),
    demoVideoUrl: sanitizeSafeUrl(input.demoVideoUrl, 500),
    gallery: cleanGallery,
  };
}

function mapDocToProject(id: string, data: Record<string, unknown>): FirestoreProject {
  return {
    id,
    slug: String(data.slug || id),
    order: typeof data.order === 'number' ? data.order : 0,
    published: Boolean(data.published),
    category: (data.category as Exclude<ProjectCategory, 'all'>) || 'restaurants',
    year: String(data.year || '2026'),
    name: (data.name as LocalizedText) || {ar: '', en: ''},
    shortDescription: (data.shortDescription as LocalizedText) || {ar: '', en: ''},
    role: (data.role as LocalizedText) || {ar: '', en: ''},
    overview: (data.overview as LocalizedText) || {ar: '', en: ''},
    problem: (data.problem as LocalizedText) || {ar: '', en: ''},
    solution: (data.solution as LocalizedText) || {ar: '', en: ''},
    features: (data.features as {ar: string[]; en: string[]}) || {ar: [], en: []},
    technologies: Array.isArray(data.technologies) ? (data.technologies as TechKey[]) : [],
    liveUrl: String(data.liveUrl || ''),
    coverImage: String(data.coverImage || ''),
    coverAlt: (data.coverAlt as LocalizedText) || {ar: '', en: ''},
    isCoverPlaceholder: Boolean(data.isCoverPlaceholder),
    demoVideoUrl: data.demoVideoUrl ? String(data.demoVideoUrl) : undefined,
    gallery: Array.isArray(data.gallery) ? (data.gallery as ProjectGalleryItem[]) : [],
    createdAt: (data.createdAt as Timestamp) ?? null,
    updatedAt: (data.updatedAt as Timestamp) ?? null,
  };
}

// -----------------------------------------------------------------------------
// PUBLIC READS (only published projects & singleton site settings)
// -----------------------------------------------------------------------------

export async function fetchPublishedProjects(options?: {
  force?: boolean;
}): Promise<FirestoreProject[]> {
  const path = 'projects';
  return cachedFetch(
    PROJECTS_CACHE_KEY,
    async () => {
      try {
        const q = query(
          collection(db, path),
          where('published', '==', true),
          limit(50),
        );
        const snap = await getDocs(q);
        return snap.docs
          .map((d) => mapDocToProject(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => a.order - b.order);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
    {force: options?.force},
  );
}

export async function fetchPublishedProjectBySlug(
  slug: string,
): Promise<FirestoreProject | null> {
  const cachedList = getCachedValue<FirestoreProject[]>(PROJECTS_CACHE_KEY);
  if (cachedList) {
    const match = cachedList.find((p) => p.slug === slug);
    if (match) return match;
  }

  const path = 'projects';
  try {
    const q = query(
      collection(db, path),
      where('published', '==', true),
      where('slug', '==', slug),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return mapDocToProject(d.id, d.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchSiteSettings(options?: {
  force?: boolean;
}): Promise<SiteSettingsDoc | null> {
  const path = 'settings/site';
  return cachedFetch(
    SITE_SETTINGS_CACHE_KEY,
    async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'site'));
        if (!snap.exists()) return null;
        const data = snap.data() as Record<string, unknown>;
        return {
          contact: (data.contact as ContactSettings) || DEFAULT_SITE_SETTINGS.contact,
          services: Array.isArray(data.services)
            ? (data.services as ServiceItem[])
            : DEFAULT_SITE_SETTINGS.services,
          packages: Array.isArray(data.packages)
            ? (data.packages as PackageItem[])
            : DEFAULT_SITE_SETTINGS.packages,
          faq: Array.isArray(data.faq) ? (data.faq as FaqItem[]) : DEFAULT_SITE_SETTINGS.faq,
          updatedAt: (data.updatedAt as Timestamp) ?? null,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    },
    {force: options?.force},
  );
}

export function subscribePublishedProjects(
  onUpdate: (projects: FirestoreProject[]) => void,
  onError?: () => void,
): Unsubscribe {
  const q = query(
    collection(db, 'projects'),
    where('published', '==', true),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      invalidateCache(PROJECTS_CACHE_KEY);
      const list = snap.docs
        .map((d) => mapDocToProject(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.order - b.order);
      onUpdate(list);
    },
    () => {
      onError?.();
    },
  );
}

export function subscribeSiteSettings(
  onUpdate: (settings: SiteSettingsDoc | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'settings', 'site'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      invalidateCache(SITE_SETTINGS_CACHE_KEY);
      onUpdate({
        contact: (data.contact as ContactSettings) || DEFAULT_SITE_SETTINGS.contact,
        services: Array.isArray(data.services)
          ? (data.services as ServiceItem[])
          : DEFAULT_SITE_SETTINGS.services,
        packages: Array.isArray(data.packages)
          ? (data.packages as PackageItem[])
          : DEFAULT_SITE_SETTINGS.packages,
        faq: Array.isArray(data.faq) ? (data.faq as FaqItem[]) : DEFAULT_SITE_SETTINGS.faq,
        updatedAt: (data.updatedAt as Timestamp) ?? null,
      });
    },
    () => {
      // Gracefully keep current settings on transient snapshot errors
    },
  );
}

// -----------------------------------------------------------------------------
// ADMIN OPERATIONS (protected by Firestore Security Rules)
// -----------------------------------------------------------------------------

export async function fetchAllProjectsAdmin(): Promise<FirestoreProject[]> {
  const path = 'projects';
  try {
    const q = query(collection(db, path), orderBy('order', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToProject(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createProjectAdmin(
  projectId: string,
  input: ProjectDraftInput,
): Promise<void> {
  const safeId = sanitizeSlug(projectId) || `project-${Date.now()}`;
  const path = `projects/${safeId}`;
  const payload = normalizeProjectPayload({...input, slug: input.slug || safeId});

  try {
    await setDoc(doc(db, 'projects', safeId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    invalidateCache(PROJECTS_CACHE_KEY);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProjectAdmin(
  projectId: string,
  input: ProjectDraftInput,
  existingCreatedAt: Timestamp,
): Promise<void> {
  const path = `projects/${projectId}`;
  const payload = normalizeProjectPayload(input);

  try {
    await setDoc(doc(db, 'projects', projectId), {
      ...payload,
      createdAt: existingCreatedAt,
      updatedAt: serverTimestamp(),
    });
    invalidateCache(PROJECTS_CACHE_KEY);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectAdmin(projectId: string): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId));
    invalidateCache(PROJECTS_CACHE_KEY);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reorderProjectsAdmin(
  orderedProjects: FirestoreProject[],
): Promise<void> {
  const path = 'projects';
  try {
    const batch = writeBatch(db);
    orderedProjects.forEach((proj, index) => {
      if (!proj.createdAt) return;
      const payload = normalizeProjectPayload({
        slug: proj.slug,
        order: index,
        published: proj.published,
        category: proj.category,
        year: proj.year,
        name: proj.name,
        shortDescription: proj.shortDescription,
        role: proj.role,
        overview: proj.overview,
        problem: proj.problem,
        solution: proj.solution,
        features: proj.features,
        technologies: proj.technologies,
        liveUrl: proj.liveUrl,
        coverImage: proj.coverImage,
        coverAlt: proj.coverAlt,
        isCoverPlaceholder: Boolean(proj.isCoverPlaceholder),
        demoVideoUrl: proj.demoVideoUrl || '',
        gallery: proj.gallery,
      });
      batch.set(doc(db, 'projects', proj.id), {
        ...payload,
        createdAt: proj.createdAt,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    invalidateCache(PROJECTS_CACHE_KEY);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveSiteSettingsAdmin(
  settings: Omit<SiteSettingsDoc, 'updatedAt'>,
): Promise<void> {
  const path = 'settings/site';
  const cleanContact: ContactSettings = {
    whatsappNumberIntl: settings.contact.whatsappNumberIntl.replace(/[^\d]/g, '').slice(0, 20),
    phoneDisplay: settings.contact.phoneDisplay.trim().slice(0, 25),
    supportWhatsappNumberIntl: (settings.contact.supportWhatsappNumberIntl || '')
      .replace(/[^\d]/g, '')
      .slice(0, 20),
    supportPhoneDisplay: (settings.contact.supportPhoneDisplay || '').trim().slice(0, 25),
    facebookUrl: sanitizeSafeUrl(settings.contact.facebookUrl, 300),
    defaultWhatsappMessage: {
      ar: settings.contact.defaultWhatsappMessage.ar.trim().slice(0, 300),
      en: settings.contact.defaultWhatsappMessage.en.trim().slice(0, 300),
    },
  };

  const cleanServices = settings.services.slice(0, 12).map((s) => ({
    id: sanitizeSlug(s.id) || `service-${Math.random().toString(36).slice(2, 7)}`,
    icon: s.icon,
    title: {
      ar: s.title.ar.trim().slice(0, 120),
      en: s.title.en.trim().slice(0, 120),
    },
    description: {
      ar: s.description.ar.trim().slice(0, 400),
      en: s.description.en.trim().slice(0, 400),
    },
  }));

  const cleanPackages = settings.packages.slice(0, 6).map((p) => ({
    id: sanitizeSlug(p.id) || `pkg-${Math.random().toString(36).slice(2, 7)}`,
    name: {
      ar: p.name.ar.trim().slice(0, 100),
      en: p.name.en.trim().slice(0, 100),
    },
    summary: {
      ar: p.summary.ar.trim().slice(0, 300),
      en: p.summary.en.trim().slice(0, 300),
    },
    recommended: Boolean(p.recommended),
    showPrice: Boolean(p.showPrice),
    price: {
      ar: (p.price?.ar || '').trim().slice(0, 80),
      en: (p.price?.en || '').trim().slice(0, 80),
    },
    discountEnabled: Boolean(p.discountEnabled),
    discountPrice: {
      ar: (p.discountPrice?.ar || '').trim().slice(0, 80),
      en: (p.discountPrice?.en || '').trim().slice(0, 80),
    },
    discountLabel: {
      ar: (p.discountLabel?.ar || '').trim().slice(0, 40),
      en: (p.discountLabel?.en || '').trim().slice(0, 40),
    },
    features: {
      ar: p.features.ar.map((f) => f.trim().slice(0, 240)).filter(Boolean).slice(0, 20),
      en: p.features.en.map((f) => f.trim().slice(0, 240)).filter(Boolean).slice(0, 20),
    },
  }));

  const cleanFaq = settings.faq.slice(0, 25).map((item) => ({
    id: sanitizeSlug(item.id) || `faq-${Math.random().toString(36).slice(2, 7)}`,
    question: {
      ar: item.question.ar.trim().slice(0, 240),
      en: item.question.en.trim().slice(0, 240),
    },
    answer: {
      ar: item.answer.ar.trim().slice(0, 1200),
      en: item.answer.en.trim().slice(0, 1200),
    },
  }));

  try {
    await setDoc(doc(db, 'settings', 'site'), {
      contact: cleanContact,
      services: cleanServices,
      packages: cleanPackages,
      faq: cleanFaq,
      updatedAt: serverTimestamp(),
    });
    invalidateCache(SITE_SETTINGS_CACHE_KEY);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Explicit one-click seed triggered ONLY by the authenticated admin in /admin.
 * Seeds Al Atawla as the first project and default site settings if not yet created.
 */
export async function seedInitialDataAdmin(): Promise<{
  seededProject: boolean;
  seededSettings: boolean;
}> {
  let seededProject = false;
  let seededSettings = false;

  const firstProject = PROJECTS[0];
  if (firstProject) {
    const projSnap = await getDoc(doc(db, 'projects', firstProject.id));
    if (!projSnap.exists()) {
      await createProjectAdmin(firstProject.id, {
        slug: firstProject.slug,
        order: 0,
        published: true,
        category: firstProject.category,
        year: firstProject.year,
        name: firstProject.name,
        shortDescription: firstProject.shortDescription,
        role: firstProject.role,
        overview: firstProject.overview,
        problem: firstProject.problem,
        solution: firstProject.solution,
        features: firstProject.features,
        technologies: firstProject.technologies,
        liveUrl: firstProject.liveUrl,
        coverImage: firstProject.coverImage,
        coverAlt: firstProject.coverAlt,
        isCoverPlaceholder: Boolean(firstProject.isCoverPlaceholder),
        demoVideoUrl: firstProject.demoVideoUrl || '',
        gallery: firstProject.gallery,
      });
      seededProject = true;
    }
  }

  const settingsSnap = await getDoc(doc(db, 'settings', 'site'));
  if (!settingsSnap.exists()) {
    await saveSiteSettingsAdmin(DEFAULT_SITE_SETTINGS);
    seededSettings = true;
  }

  return {seededProject, seededSettings};
}

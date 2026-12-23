import type {LocalizedText, PackageItem} from '../data/portfolioData';

export interface PackageTierMeta {
  deliveryTime: LocalizedText;
  revisions: LocalizedText;
  supportDuration: LocalizedText;
  supportDays: number;
}

const META_BY_ID: Record<string, PackageTierMeta> = {
  basic: {
    deliveryTime: {ar: '3–5 أيام', en: '3–5 days'},
    revisions: {ar: 'جولتا تعديل مجاناً', en: '2 free revisions'},
    supportDuration: {ar: 'دعم فني 14 يوماً', en: '14 days support'},
    supportDays: 14,
  },
  professional: {
    deliveryTime: {ar: '7–10 أيام', en: '7–10 days'},
    revisions: {ar: '3 جولات تعديل مجاناً', en: '3 free revisions'},
    supportDuration: {ar: 'دعم فني 30 يوماً', en: '30 days support'},
    supportDays: 30,
  },
  advanced: {
    deliveryTime: {ar: '14–21 يوماً', en: '14–21 days'},
    revisions: {ar: 'تعديلات مرنة قبل التسليم', en: 'Flexible pre-launch revisions'},
    supportDuration: {ar: 'دعم فني 45 يوماً', en: '45 days support'},
    supportDays: 45,
  },
};

const FALLBACK_BY_INDEX: PackageTierMeta[] = [
  META_BY_ID.basic,
  META_BY_ID.professional,
  META_BY_ID.advanced,
];

/**
 * Returns delivery time, free revision rounds, and post-launch support window
 * for a package without mutating the Firestore-validated PackageItem schema.
 */
export function getPackageTierMeta(
  pkg: Pick<PackageItem, 'id'>,
  index: number,
  total: number,
): PackageTierMeta {
  const normalizedId = pkg.id.trim().toLowerCase();
  if (normalizedId in META_BY_ID) {
    return META_BY_ID[normalizedId];
  }
  if (index === 0) return FALLBACK_BY_INDEX[0];
  if (index === total - 1 && total >= 2) return FALLBACK_BY_INDEX[2];
  return FALLBACK_BY_INDEX[1];
}

export function getPackageSupportDaysById(packageId: string): number {
  const normalizedId = packageId.trim().toLowerCase();
  if (normalizedId in META_BY_ID) {
    return META_BY_ID[normalizedId].supportDays;
  }
  return 14;
}

export interface PackageSupportWindow {
  totalDays: number;
  elapsedDays: number;
  remainingDays: number;
  isExpired: boolean;
  expiresAtMs: number;
}

/**
 * Computes whether a package's included support window is still open.
 * Example: totalDays = 14 → open on days 1..14, automatically closed on day 15+.
 */
export function getPackageSupportWindow(
  packageId: string,
  startAtMs: number,
  nowMs: number = Date.now(),
): PackageSupportWindow {
  const totalDays = getPackageSupportDaysById(packageId);
  const dayMs = 24 * 60 * 60 * 1000;
  const expiresAtMs = startAtMs + totalDays * dayMs;
  const elapsedMs = Math.max(0, nowMs - startAtMs);
  const elapsedDays = Math.floor(elapsedMs / dayMs);
  const isExpired = nowMs >= expiresAtMs;
  const remainingDays = isExpired ? 0 : Math.max(1, Math.ceil((expiresAtMs - nowMs) / dayMs));

  return {
    totalDays,
    elapsedDays,
    remainingDays,
    isExpired,
    expiresAtMs,
  };
}

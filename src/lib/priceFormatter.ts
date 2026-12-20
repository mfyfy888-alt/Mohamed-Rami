import type {Language, LocalizedText} from '../data/portfolioData';

/** Approximate USD -> EGP fallback rate used only when a package price is missing or written in the other currency. */
export const DEFAULT_USD_TO_EGP_RATE = 54;

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function normalizeDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/٬/g, ',');
}

function hasEgpMarker(text: string): boolean {
  return /ج\.?\s*م|جنيه|egp/i.test(text);
}

function hasUsdMarker(text: string): boolean {
  return /\$|usd|دولار/i.test(text);
}

function formatNumberEn(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

function roundNiceEgp(egp: number): number {
  if (egp >= 1000) return Math.round(egp / 50) * 50;
  if (egp >= 100) return Math.round(egp / 10) * 10;
  return Math.round(egp);
}

function convertUsdStringToEgp(raw: string): string {
  const normalized = normalizeDigits(raw);
  const replaced = normalized
    .replace(/\bUSD\b|\$|دولار(?:\s+أمريكي)?/gi, '')
    .replace(/\d+(?:,\d{3})*(?:\.\d+)?/g, (match) => {
      const num = parseFloat(match.replace(/,/g, ''));
      if (!Number.isFinite(num) || num <= 0) return match;
      return formatNumberEn(roundNiceEgp(num * DEFAULT_USD_TO_EGP_RATE));
    })
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!replaced) return '';
  return hasEgpMarker(replaced) ? replaced : `${replaced} ج.م`;
}

function convertEgpStringToUsd(raw: string): string {
  const normalized = normalizeDigits(raw);
  // Strip Arabic introductory words if converting from Arabic-only text
  const stripped = normalized
    .replace(/يبدأ\s+من/g, 'From')
    .replace(/ابتداءً\s+من/g, 'From')
    .replace(/ج\.?\s*م|جنيه(?:\s+مصري)?|\bEGP\b/gi, '')
    .replace(/\d+(?:,\d{3})*(?:\.\d+)?/g, (match) => {
      const num = parseFloat(match.replace(/,/g, ''));
      if (!Number.isFinite(num) || num <= 0) return match;
      const usd = Math.max(1, Math.round(num / DEFAULT_USD_TO_EGP_RATE));
      return `$${formatNumberEn(usd)}`;
    })
    .replace(/\s{2,}/g, ' ')
    .trim();

  return stripped;
}

function formatBareArabicEgp(raw: string): string {
  const normalized = normalizeDigits(raw).trim();
  const withFormattedNumbers = normalized.replace(
    /\d+(?:,\d{3})*(?:\.\d+)?/g,
    (match) => {
      const num = parseFloat(match.replace(/,/g, ''));
      return Number.isFinite(num) ? formatNumberEn(num) : match;
    },
  );
  return `${withFormattedNumbers} ج.م`;
}

function formatBareEnglishUsd(raw: string): string {
  const normalized = normalizeDigits(raw).trim();
  return normalized.replace(/\d+(?:,\d{3})*(?:\.\d+)?/g, (match) => {
    const num = parseFloat(match.replace(/,/g, ''));
    return Number.isFinite(num) ? `$${formatNumberEn(num)}` : match;
  });
}

/**
 * Formats a package price according to the active site language:
 * - Arabic (`ar`): always displays Egyptian Pounds (ج.م) when numeric/USD.
 * - English (`en`): always displays US Dollars ($) when numeric/EGP.
 * Respects explicit custom values saved in the matching language currency first.
 */
export function formatPackagePrice(
  price: LocalizedText | undefined,
  lang: Language,
): string {
  const rawAr = (price?.ar || '').trim();
  const rawEn = (price?.en || '').trim();

  if (lang === 'ar') {
    if (rawAr) {
      if (hasEgpMarker(rawAr)) {
        return normalizeDigits(rawAr)
          .replace(/جنيه(?:\s+مصري)?|\bEGP\b|ج\.\s*م\.?/gi, 'ج.م')
          .replace(/\s{2,}/g, ' ')
          .trim();
      }
      if (hasUsdMarker(rawAr)) return convertUsdStringToEgp(rawAr);
      if (/\d/.test(normalizeDigits(rawAr))) return formatBareArabicEgp(rawAr);
      return rawAr;
    }
    if (rawEn) {
      if (hasEgpMarker(rawEn)) {
        return normalizeDigits(rawEn)
          .replace(/جنيه(?:\s+مصري)?|\bEGP\b|ج\.\s*م\.?/gi, 'ج.م')
          .replace(/\s{2,}/g, ' ')
          .trim();
      }
      if (/\d/.test(normalizeDigits(rawEn))) return convertUsdStringToEgp(rawEn);
      return rawEn;
    }
    return '';
  }

  // English mode: USD
  if (rawEn) {
    if (hasUsdMarker(rawEn)) {
      const normalized = normalizeDigits(rawEn)
        .replace(/دولار(?:\s+أمريكي)?/g, 'USD')
        .trim();
      if (!normalized.includes('$') && /\bUSD\b/i.test(normalized)) {
        const cleaned = normalized.replace(/\bUSD\b/gi, '').replace(/\s{2,}/g, ' ').trim();
        return formatBareEnglishUsd(cleaned);
      }
      return normalized;
    }
    if (hasEgpMarker(rawEn)) return convertEgpStringToUsd(rawEn);
    if (/\d/.test(normalizeDigits(rawEn))) return formatBareEnglishUsd(rawEn);
    return rawEn;
  }
  if (rawAr) {
    if (hasUsdMarker(rawAr)) {
      const cleaned = normalizeDigits(rawAr)
        .replace(/دولار(?:\s+أمريكي)?|\bUSD\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      return cleaned.includes('$') ? cleaned : formatBareEnglishUsd(cleaned);
    }
    if (/\d/.test(normalizeDigits(rawAr))) return convertEgpStringToUsd(rawAr);
    return rawAr;
  }
  return '';
}

function extractFirstNumber(text: string): number | null {
  const normalized = normalizeDigits(text);
  const match = normalized.match(/\d+(?:,\d{3})*(?:\.\d+)?/);
  if (!match) return null;
  const num = parseFloat(match[0].replace(/,/g, ''));
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Calculates the rounded discount percentage between two formatted prices in the same currency.
 * Returns null if a valid percentage (1%–99%) cannot be determined.
 */
export function computeDiscountPercent(
  originalFormatted: string,
  discountedFormatted: string,
): number | null {
  const orig = extractFirstNumber(originalFormatted);
  const disc = extractFirstNumber(discountedFormatted);
  if (!orig || !disc || disc >= orig) return null;
  const pct = Math.round(((orig - disc) / orig) * 100);
  if (pct < 1 || pct > 99) return null;
  return pct;
}

/**
 * Computes a discounted LocalizedText price pair (EGP & USD) given an original price and discount percent (1-95).
 */
export function applyPercentDiscount(
  price: LocalizedText | undefined,
  percent: number,
): LocalizedText {
  const safePct = Math.min(95, Math.max(1, Math.round(percent)));
  const factor = (100 - safePct) / 100;

  const arOrig = formatPackagePrice(price, 'ar');
  const enOrig = formatPackagePrice(price, 'en');

  const arNum = arOrig ? extractFirstNumber(arOrig) : null;
  const enNum = enOrig ? extractFirstNumber(enOrig) : null;

  const ar = arNum ? `${formatNumberEn(Math.max(1, roundNiceEgp(arNum * factor)))} ج.م` : '';
  const en = enNum ? `$${formatNumberEn(Math.max(1, Math.round(enNum * factor)))}` : '';

  return {ar, en};
}

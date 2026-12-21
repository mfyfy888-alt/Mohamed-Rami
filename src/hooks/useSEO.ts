import {useEffect} from 'react';
import {SITE_CONFIG, type Language} from '../data/portfolioData';

interface SEOOptions {
  title: string;
  description: string;
  lang: Language;
  path?: string;
  ogImage?: string;
  ogType?: 'website' | 'article';
  jsonLd?: Record<string, unknown>;
}

function ensureMetaTag(
  selector: string,
  createAttrs: Record<string, string>,
  attribute: 'content' | 'href',
  value: string,
) {
  let el = document.querySelector(selector);
  if (!el) {
    const isLink = selector.startsWith('link');
    el = document.createElement(isLink ? 'link' : 'meta');
    Object.entries(createAttrs).forEach(([k, v]) => el!.setAttribute(k, v));
    document.head.appendChild(el);
  }
  el.setAttribute(attribute, value);
}

export function useSEO({
  title,
  description,
  lang,
  path = '',
  ogImage,
  ogType = 'website',
  jsonLd,
}: SEOOptions) {
  const jsonLdKey = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    document.title = title;

    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : SITE_CONFIG.siteUrl;
    const canonicalPath =
      path || (typeof window !== 'undefined' ? window.location.pathname : '/');
    const canonicalUrl = `${origin}${canonicalPath}`;
    const imageUrl = ogImage
      ? ogImage.startsWith('http')
        ? ogImage
        : `${origin}${ogImage}`
      : `${origin}${SITE_CONFIG.seo.ogImage}`;

    ensureMetaTag(
      'meta[name="description"]',
      {name: 'description'},
      'content',
      description,
    );
    ensureMetaTag('meta[property="og:type"]', {property: 'og:type'}, 'content', ogType);
    ensureMetaTag(
      'meta[property="og:title"]',
      {property: 'og:title'},
      'content',
      title,
    );
    ensureMetaTag(
      'meta[property="og:description"]',
      {property: 'og:description'},
      'content',
      description,
    );
    ensureMetaTag(
      'meta[property="og:image"]',
      {property: 'og:image'},
      'content',
      imageUrl,
    );
    ensureMetaTag(
      'meta[property="og:locale"]',
      {property: 'og:locale'},
      'content',
      lang === 'ar' ? 'ar_EG' : 'en_US',
    );
    ensureMetaTag('meta[property="og:url"]', {property: 'og:url'}, 'content', canonicalUrl);
    ensureMetaTag(
      'meta[name="twitter:card"]',
      {name: 'twitter:card'},
      'content',
      'summary_large_image',
    );
    ensureMetaTag(
      'meta[name="twitter:title"]',
      {name: 'twitter:title'},
      'content',
      title,
    );
    ensureMetaTag(
      'meta[name="twitter:description"]',
      {name: 'twitter:description'},
      'content',
      description,
    );
    ensureMetaTag(
      'meta[name="twitter:image"]',
      {name: 'twitter:image'},
      'content',
      imageUrl,
    );
    ensureMetaTag('link[rel="canonical"]', {rel: 'canonical'}, 'href', canonicalUrl);
    ensureMetaTag(
      'link[rel="alternate"][hreflang="ar"]',
      {rel: 'alternate', hreflang: 'ar'},
      'href',
      `${canonicalUrl}?lang=ar`,
    );
    ensureMetaTag(
      'link[rel="alternate"][hreflang="en"]',
      {rel: 'alternate', hreflang: 'en'},
      'href',
      `${canonicalUrl}?lang=en`,
    );
    ensureMetaTag(
      'link[rel="alternate"][hreflang="x-default"]',
      {rel: 'alternate', hreflang: 'x-default'},
      'href',
      canonicalUrl,
    );

    if (jsonLdKey) {
      let scriptEl = document.getElementById('schema-jsonld') as HTMLScriptElement | null;
      const previousContent = scriptEl?.textContent || '';
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = 'schema-jsonld';
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = jsonLdKey;

      return () => {
        const el = document.getElementById('schema-jsonld');
        if (el && previousContent) {
          el.textContent = previousContent;
        }
      };
    }
  }, [title, description, lang, path, ogImage, ogType, jsonLdKey]);
}

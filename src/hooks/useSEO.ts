import {useEffect} from 'react';
import {SITE_CONFIG, type Language} from '../data/portfolioData';

interface SEOOptions {
  title: string;
  description: string;
  lang: Language;
  path?: string;
  ogImage?: string;
}

function setMetaTag(selector: string, attribute: 'content' | 'href', value: string) {
  let el = document.querySelector(selector);
  if (!el) return;
  el.setAttribute(attribute, value);
}

export function useSEO({title, description, lang, path = '', ogImage}: SEOOptions) {
  useEffect(() => {
    document.title = title;

    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : SITE_CONFIG.siteUrl;
    const canonicalPath = path || (typeof window !== 'undefined' ? window.location.pathname : '/');
    const canonicalUrl = `${origin}${canonicalPath}`;
    const imageUrl = ogImage
      ? ogImage.startsWith('http')
        ? ogImage
        : `${origin}${ogImage}`
      : `${origin}${SITE_CONFIG.seo.ogImage}`;

    setMetaTag('meta[name="description"]', 'content', description);
    setMetaTag('meta[property="og:title"]', 'content', title);
    setMetaTag('meta[property="og:description"]', 'content', description);
    setMetaTag('meta[property="og:image"]', 'content', imageUrl);
    setMetaTag('meta[property="og:locale"]', 'content', lang === 'ar' ? 'ar_EG' : 'en_US');
    setMetaTag('meta[name="twitter:title"]', 'content', title);
    setMetaTag('meta[name="twitter:description"]', 'content', description);
    setMetaTag('meta[name="twitter:image"]', 'content', imageUrl);
    setMetaTag('link[rel="canonical"]', 'href', canonicalUrl);
    setMetaTag('link[rel="alternate"][hreflang="ar"]', 'href', `${canonicalUrl}?lang=ar`);
    setMetaTag('link[rel="alternate"][hreflang="en"]', 'href', `${canonicalUrl}?lang=en`);
    setMetaTag('link[rel="alternate"][hreflang="x-default"]', 'href', canonicalUrl);

    let ogUrl = document.querySelector('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.setAttribute('content', canonicalUrl);
  }, [title, description, lang, path, ogImage]);
}

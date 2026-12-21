import React, {useEffect, useState} from 'react';
import {Link, useParams} from 'react-router-dom';
import {ArrowLeft, ArrowRight, Clock, Loader2} from 'lucide-react';
import {SITE_CONFIG} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {useSEO} from '../hooks/useSEO';
import {BLOG_CATEGORY_LABELS, fetchPostBySlug, type BlogPostDoc} from '../lib/blogService';
import {WhatsAppIcon} from '../components/SocialIcons';

export const BlogPostPage: React.FC = () => {
  const {slug} = useParams<{slug: string}>();
  const {lang, isRTL} = useLanguage();
  const {buildDynamicWhatsAppUrl} = useSiteData();
  const [post, setPost] = useState<BlogPostDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    fetchPostBySlug(slug)
      .then((found) => {
        if (active) setPost(found);
      })
      .catch(() => {
        if (active) setPost(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useSEO({
    title: post
      ? `${post.title[lang]} | ${SITE_CONFIG.name[lang]}`
      : `${lang === 'ar' ? 'المقال غير موجود' : 'Article Not Found'} | ${SITE_CONFIG.name[lang]}`,
    description: post ? post.excerpt[lang] : SITE_CONFIG.seo.homeDescription[lang],
    lang,
    path: post ? `/blog/${post.slug}` : '/blog',
    ogImage: post?.coverImage || undefined,
    ogType: 'article',
    jsonLd: post
      ? {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title[lang],
          description: post.excerpt[lang],
          image: post.coverImage || undefined,
          inLanguage: lang === 'ar' ? 'ar-EG' : 'en-US',
          author: {
            '@type': 'Person',
            name: 'Mohamed Rami',
            alternateName: 'محمد رامي',
            url: SITE_CONFIG.siteUrl,
          },
        }
      : undefined,
  });

  if (loading) {
    return (
      <div className="flex min-h-[60svh] items-center justify-center bg-[#0B1020]">
        <Loader2 className="h-7 w-7 animate-spin text-[#22D3EE]" />
      </div>
    );
  }

  if (!post) {
    return (
      <section className="flex min-h-[65svh] items-center justify-center bg-[#0B1020] px-4">
        <div className="theme-card max-w-md rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#F1F5F9]">
            {lang === 'ar' ? 'المقال غير موجود' : 'Article not found'}
          </h1>
          <Link
            to="/blog"
            className="inline-flex h-11 items-center gap-2 rounded-xl brand-gradient-bg px-6 text-sm font-semibold text-[#F1F5F9]"
          >
            <BackArrow className="h-4 w-4" />
            <span>{lang === 'ar' ? 'العودة للمدونة' : 'Back to Blog'}</span>
          </Link>
        </div>
      </section>
    );
  }

  const paragraphs = post.content[lang]
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article className="min-h-[75svh] bg-[#0B1020] pb-20 pt-10 sm:pt-14">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/blog"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#818CF8] hover:text-[#22D3EE]"
        >
          <BackArrow className="h-4 w-4" />
          <span>{lang === 'ar' ? 'العودة للمدونة' : 'Back to Blog'}</span>
        </Link>

        <header className="mt-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#22D3EE]">
            <span>{BLOG_CATEGORY_LABELS[post.category][lang]}</span>
            <span aria-hidden="true" className="text-[#6366F1]/40">·</span>
            <span className="inline-flex items-center gap-1 text-[#94A3B8]">
              <Clock className="h-3.5 w-3.5" />
              <span>
                {lang === 'ar' ? `${post.readTimeMin} دقائق قراءة` : `${post.readTimeMin} min read`}
              </span>
            </span>
          </div>
          <h1 className="font-display mt-3 text-3xl font-bold leading-snug text-[#F1F5F9] sm:text-4xl">
            {post.title[lang]}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#94A3B8] sm:text-lg">
            {post.excerpt[lang]}
          </p>
        </header>

        {post.coverImage && (
          <div className="mt-8 overflow-hidden rounded-2xl border border-[#6366F1]/25 bg-[#121A33]">
            <img
              src={post.coverImage}
              alt={post.title[lang]}
              referrerPolicy="no-referrer"
              className="aspect-[16/9] w-full object-cover"
            />
          </div>
        )}

        <div className="theme-divider my-9" />

        <div className="space-y-5 text-base leading-8 text-[#CBD5E1]">
          {paragraphs.map((para, idx) => (
            <p key={idx} className="whitespace-pre-line">
              {para}
            </p>
          ))}
        </div>

        <div className="mt-14 rounded-2xl border border-[#6366F1]/30 bg-[#121A33] p-6 sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
              {lang === 'ar' ? 'هل تريد تطبيق هذا في مشروعك؟' : 'Want to apply this to your website?'}
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">
              {lang === 'ar'
                ? 'تواصل معي الآن وسأساعدك بخطة عملية واضحة.'
                : 'Reach out now for a clear implementation plan.'}
            </p>
          </div>
          <a
            href={buildDynamicWhatsAppUrl(
              lang === 'ar'
                ? `مرحباً، قرأت مقال "${post.title.ar}" وأريد الاستفسار عن تنفيذ فكرة مشابهة.`
                : `Hello, I read "${post.title.en}" and want to discuss a project.`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-[#25D366] px-5 text-xs font-bold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors sm:mt-0 whitespace-nowrap"
          >
            <WhatsAppIcon className="h-4 w-4" />
            <span>{lang === 'ar' ? 'تواصل عبر واتساب' : 'Chat on WhatsApp'}</span>
          </a>
        </div>
      </div>
    </article>
  );
};

export default BlogPostPage;

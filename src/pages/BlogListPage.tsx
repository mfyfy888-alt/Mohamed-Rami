import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft, ArrowRight, BookOpen, Clock, Loader2} from 'lucide-react';
import {SITE_CONFIG} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useSEO} from '../hooks/useSEO';
import {
  BLOG_CATEGORY_LABELS,
  fetchPublishedPosts,
  type BlogCategory,
  type BlogPostDoc,
} from '../lib/blogService';

const CATS: Array<'all' | BlogCategory> = ['all', 'tips', 'web_dev', 'seo', 'restaurants', 'business'];

export const BlogListPage: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const [posts, setPosts] = useState<BlogPostDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<'all' | BlogCategory>('all');
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  useSEO({
    title:
      lang === 'ar'
        ? `المدونة والنصائح التقنية | ${SITE_CONFIG.name.ar}`
        : `Blog & Technical Tips | ${SITE_CONFIG.name.en}`,
    description:
      lang === 'ar'
        ? 'مقالات ونصائح عملية في تصميم المواقع، تحسين محركات البحث SEO، وتطوير أعمال المطاعم والشركات.'
        : 'Practical articles and tips on web development, SEO, and growing restaurants and businesses online.',
    lang,
    path: '/blog',
  });

  useEffect(() => {
    let active = true;
    fetchPublishedPosts()
      .then((list) => {
        if (active) setPosts(list);
      })
      .catch(() => {
        if (active) setPosts([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered =
    category === 'all' ? posts : posts.filter((p) => p.category === category);

  return (
    <section className="min-h-[72svh] bg-[#0B1020] py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE]">
            <BookOpen className="h-3.5 w-3.5" />
            <span>{lang === 'ar' ? 'المدونة التقنية' : 'Tech Blog'}</span>
          </p>
          <h1 className="font-display mt-2 text-3xl font-bold text-[#F1F5F9] sm:text-5xl">
            {lang === 'ar' ? 'مقالات ونصائح لتطوير مشروعك' : 'Articles & Growth Tips'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
            {lang === 'ar'
              ? 'أفكار عملية وشروحات مبسطة تساعدك تحقق أقصى استفادة من موقعك الإلكتروني.'
              : 'Practical insights to help your business website perform faster and convert better.'}
          </p>
        </div>

        {posts.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-1.5 rounded-xl border border-[#6366F1]/22 bg-[#121A33] p-1 w-fit">
            {CATS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`h-9 rounded-lg px-3.5 text-xs font-medium transition-colors cursor-pointer ${
                  category === c
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#94A3B8] hover:text-[#22D3EE]'
                }`}
              >
                {c === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : BLOG_CATEGORY_LABELS[c][lang]}
              </button>
            ))}
          </div>
        )}

        <div className="theme-divider my-10" />

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-[#22D3EE]" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="theme-card rounded-2xl p-12 text-center space-y-3">
            <BookOpen className="mx-auto h-10 w-10 text-[#6366F1]/70" />
            <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
              {lang === 'ar' ? 'لا توجد مقالات منشورة حالياً' : 'No published articles yet'}
            </h2>
            <p className="mx-auto max-w-md text-sm text-[#94A3B8]">
              {lang === 'ar'
                ? 'سيتم نشر مقالات ونصائح تقنية مفيدة هنا قريباً.'
                : 'Helpful web development guides and tips will appear here soon.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((post) => (
              <Link
                key={post.id}
                to={`/blog/${post.slug}`}
                className="theme-card group flex flex-col overflow-hidden rounded-2xl"
              >
                {post.coverImage && (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#0B1020]">
                    <img
                      src={post.coverImage}
                      alt={post.title[lang]}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#22D3EE]">
                      <span>{BLOG_CATEGORY_LABELS[post.category][lang]}</span>
                      <span aria-hidden="true" className="text-[#6366F1]/40">·</span>
                      <span className="inline-flex items-center gap-1 text-[#94A3B8]">
                        <Clock className="h-3 w-3" />
                        <span>
                          {lang === 'ar' ? `${post.readTimeMin} د قراءة` : `${post.readTimeMin} min`}
                        </span>
                      </span>
                    </div>
                    <h2 className="font-display mt-2 text-lg font-bold text-[#F1F5F9] group-hover:text-[#22D3EE] transition-colors">
                      {post.title[lang]}
                    </h2>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">
                      {post.excerpt[lang]}
                    </p>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#818CF8] group-hover:text-[#22D3EE]">
                    <span>{lang === 'ar' ? 'اقرأ المقال' : 'Read Article'}</span>
                    <ArrowIcon className="h-3.5 w-3.5" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default BlogListPage;

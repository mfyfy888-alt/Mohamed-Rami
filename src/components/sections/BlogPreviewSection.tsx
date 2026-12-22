import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft, ArrowRight, BookOpen, Clock} from 'lucide-react';
import {useLanguage} from '../../context/LanguageContext';
import {BLOG_CATEGORY_LABELS, fetchPublishedPosts, type BlogPostDoc} from '../../lib/blogService';
import {Reveal} from '../Reveal';

export const BlogPreviewSection: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const [posts, setPosts] = useState<BlogPostDoc[]>([]);
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  useEffect(() => {
    let active = true;
    fetchPublishedPosts()
      .then((list) => {
        if (active) setPosts(list.slice(0, 3));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Stay honest: render nothing until admin publishes at least one article
  if (posts.length === 0) return null;

  return (
    <section className="border-t border-[#6366F1]/12 bg-[#0B1020] py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE]">
                <BookOpen className="h-3.5 w-3.5" />
                <span>{lang === 'ar' ? 'المدونة والنصائح' : 'Tech Blog'}</span>
              </p>
              <h2 className="font-display mt-2 text-2xl font-bold text-[#F1F5F9] sm:text-4xl">
                {lang === 'ar' ? 'أحدث المقالات والنصائح' : 'Latest Articles & Tips'}
              </h2>
            </div>
            <Link
              to="/blog"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#6366F1]/35 bg-[#121A33] px-4 text-xs font-semibold text-[#F1F5F9] hover:border-[#22D3EE] hover:text-[#22D3EE]"
            >
              <span>{lang === 'ar' ? 'عرض كل المقالات' : 'View All Articles'}</span>
              <ArrowIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {posts.map((post, idx) => (
            <Reveal key={post.id} delay={idx * 0.06}>
              <Link
                to={`/blog/${post.slug}`}
                className="theme-card group flex h-full flex-col overflow-hidden rounded-2xl p-5 sm:p-6"
              >
                <div className="flex items-center gap-2 text-xs text-[#22D3EE]">
                  <span>{BLOG_CATEGORY_LABELS[post.category][lang]}</span>
                  <span aria-hidden="true" className="text-[#6366F1]/40">·</span>
                  <span className="inline-flex items-center gap-1 text-[#94A3B8]">
                    <Clock className="h-3 w-3" />
                    <span>
                      {lang === 'ar' ? `${post.readTimeMin} د` : `${post.readTimeMin}m`}
                    </span>
                  </span>
                </div>
                <h3 className="font-display mt-2 text-lg font-bold text-[#F1F5F9] group-hover:text-[#22D3EE] transition-colors">
                  {post.title[lang]}
                </h3>
                <p className="mt-2 line-clamp-3 flex-1 text-sm text-[#94A3B8]">
                  {post.excerpt[lang]}
                </p>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
};

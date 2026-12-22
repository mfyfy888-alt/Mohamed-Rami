import React, {useEffect, useMemo, useRef, useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {AnimatePresence, motion} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  Calendar,
  FileDown,
  Globe,
  Home,
  Layers,
  Moon,
  Search,
  Sparkles,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {useTheme} from '../context/ThemeContext';
import {useSiteData} from '../context/SiteDataContext';
import {fetchPublishedProjects, type FirestoreProject} from '../lib/portfolioService';
import {WhatsAppIcon} from './SocialIcons';

export const OPEN_COMMAND_PALETTE_EVENT = 'mr:open-command-palette';
export const OPEN_BOOKING_MODAL_EVENT = 'mr:open-booking-modal';

export interface BookingModalPrefill {
  topic?: 'new_website' | 'restaurant_menu' | 'dashboard' | 'ecommerce' | 'redesign' | 'consultation';
  notes?: string;
}

export function triggerCommandPalette(): void {
  window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT));
}

export function triggerBookingModal(prefill?: BookingModalPrefill): void {
  window.dispatchEvent(new CustomEvent<BookingModalPrefill | undefined>(OPEN_BOOKING_MODAL_EVENT, {detail: prefill}));
}

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  keywords: string;
  icon: React.ReactNode;
  action: () => void;
}

export const CommandPalette: React.FC = () => {
  const {lang, isRTL, toggleLang} = useLanguage();
  const {isDark, toggleTheme} = useTheme();
  const {settings, buildDynamicWhatsAppUrl} = useSiteData();
  const navigate = useNavigate();
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [queryText, setQueryText] = useState('');
  const [projects, setProjects] = useState<FirestoreProject[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const GoArrow = isRTL ? ArrowLeft : ArrowRight;

  // Global keyboard shortcut (Ctrl+K / Cmd+K) + custom event trigger
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable),
      );
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !isEditable) {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    const onCustomOpen = () => setOpen(true);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onCustomOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onCustomOpen);
    };
  }, [open]);

  // Lazy-fetch projects once when palette is opened
  useEffect(() => {
    if (!open) return;
    setQueryText('');
    setActiveIdx(0);
    window.setTimeout(() => inputRef.current?.focus(), 40);

    if (projects.length === 0) {
      fetchPublishedProjects()
        .then((list) => setProjects(list))
        .catch(() => {});
    }
  }, [open, projects.length]);

  const jumpToSection = (sectionId: string) => {
    setOpen(false);
    const runScroll = () => {
      const el = document.getElementById(sectionId);
      if (!el) return;
      const headerHeight = document.querySelector('header')?.getBoundingClientRect().height || 64;
      const y = el.getBoundingClientRect().top + window.scrollY - headerHeight - 8;
      window.scrollTo({top: Math.max(0, y), behavior: 'smooth'});
    };
    if (location.pathname !== '/') {
      navigate('/');
      window.setTimeout(runScroll, 320);
    } else {
      runScroll();
    }
  };

  const items = useMemo<PaletteItem[]>(() => {
    const gNav = lang === 'ar' ? 'التنقل السريع' : 'Navigation';
    const gActions = lang === 'ar' ? 'إجراءات سريعة' : 'Quick Actions';
    const gProjects = lang === 'ar' ? 'المشاريع المنشورة' : 'Projects';

    const list: PaletteItem[] = [
      {
        id: 'nav-home',
        group: gNav,
        label: lang === 'ar' ? 'الصفحة الرئيسية' : 'Home',
        keywords: 'home الرئيسية start',
        icon: <Home className="h-4 w-4 text-[#818CF8]" />,
        action: () => {
          setOpen(false);
          navigate('/');
          window.scrollTo({top: 0, behavior: 'smooth'});
        },
      },
      {
        id: 'nav-projects',
        group: gNav,
        label: lang === 'ar' ? 'قسم الأعمال والمشاريع' : 'Projects Section',
        keywords: 'projects portfolio اعمال مشاريع',
        icon: <Layers className="h-4 w-4 text-[#22D3EE]" />,
        action: () => jumpToSection('projects'),
      },
      {
        id: 'nav-packages',
        group: gNav,
        label: lang === 'ar' ? 'الباقات والأسعار ومقارنة المزايا' : 'Packages & Comparison',
        keywords: 'packages pricing باقات اسعار مقارنة',
        icon: <Sparkles className="h-4 w-4 text-[#818CF8]" />,
        action: () => jumpToSection('packages'),
      },
      {
        id: 'nav-calculator',
        group: gNav,
        label: lang === 'ar' ? 'حساب تكلفة المشروع' : 'Project Cost Estimator',
        keywords: 'calculator cost estimate حساب تكلفة المشروع سعر',
        icon: <Calculator className="h-4 w-4 text-[#22D3EE]" />,
        action: () => jumpToSection('calculator'),
      },
      {
        id: 'nav-blog',
        group: gNav,
        label: lang === 'ar' ? 'المدونة والنصائح التقنية' : 'Blog & Tech Tips',
        keywords: 'blog articles tips مقالات مدونة نصائح',
        icon: <BookOpen className="h-4 w-4 text-[#818CF8]" />,
        action: () => {
          setOpen(false);
          navigate('/blog');
        },
      },
      {
        id: 'nav-portal',
        group: gNav,
        label: lang === 'ar' ? 'بوابة العميل ومتابعة الطلبات' : 'Client Portal',
        keywords: 'portal orders invoice بوابة العميل طلبات فواتير',
        icon: <UserCheck className="h-4 w-4 text-[#22D3EE]" />,
        action: () => {
          setOpen(false);
          navigate('/portal');
        },
      },
      {
        id: 'nav-resume',
        group: gNav,
        label: lang === 'ar' ? 'الملف التعريفي القابل للتحميل (PDF)' : 'Download Portfolio PDF / CV',
        keywords: 'pdf cv resume download ملف تعريفي تحميل سيرة ذاتية',
        icon: <FileDown className="h-4 w-4 text-[#818CF8]" />,
        action: () => {
          setOpen(false);
          navigate('/resume');
        },
      },
      {
        id: 'act-booking',
        group: gActions,
        label: lang === 'ar' ? 'حجز مكالمة / استشارة مجانية' : 'Book a Consultation Call',
        subtitle: lang === 'ar' ? 'اختر اليوم والساعة المناسبة' : 'Pick a date & time slot',
        keywords: 'book call meeting consultation حجز موعد مكالمة استشارة',
        icon: <Calendar className="h-4 w-4 text-[#22D3EE]" />,
        action: () => {
          setOpen(false);
          triggerBookingModal();
        },
      },
      {
        id: 'act-whatsapp',
        group: gActions,
        label: lang === 'ar' ? 'تواصل مباشر عبر واتساب' : 'Chat on WhatsApp',
        subtitle: settings.contact.phoneDisplay,
        keywords: 'whatsapp chat contact واتساب تواصل رقم',
        icon: <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />,
        action: () => {
          setOpen(false);
          const href = buildDynamicWhatsAppUrl(settings.contact.defaultWhatsappMessage[lang]);
          const link = document.createElement('a');
          link.href = href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        },
      },
      {
        id: 'act-theme',
        group: gActions,
        label: isDark
          ? lang === 'ar'
            ? 'التبديل إلى الوضع النهاري (Light)'
            : 'Switch to Light Mode'
          : lang === 'ar'
            ? 'التبديل إلى الوضع الليلي (Dark)'
            : 'Switch to Dark Mode',
        keywords: 'theme dark light mode وضع ليلي نهاري',
        icon: isDark ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4 text-[#6366F1]" />
        ),
        action: () => {
          toggleTheme();
          setOpen(false);
        },
      },
      {
        id: 'act-lang',
        group: gActions,
        label: lang === 'ar' ? 'Switch Language to English' : 'تغيير اللغة إلى العربية',
        keywords: 'language english arabic لغة عربي انجليزي',
        icon: <Globe className="h-4 w-4 text-[#22D3EE]" />,
        action: () => {
          toggleLang();
          setOpen(false);
        },
      },
    ];

    projects.forEach((p) => {
      list.push({
        id: `proj-${p.id}`,
        group: gProjects,
        label: p.name[lang],
        subtitle: p.shortDescription[lang],
        keywords: `${p.name.ar} ${p.name.en} ${p.slug} ${p.category}`,
        icon: <Layers className="h-4 w-4 text-[#22D3EE]" />,
        action: () => {
          setOpen(false);
          navigate(`/projects/${p.slug}`);
        },
      });
    });

    return list;
  }, [lang, isDark, projects, settings, buildDynamicWhatsAppUrl, navigate, toggleLang, toggleTheme]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
        item.keywords.toLowerCase().includes(q),
    );
  }, [items, queryText]);

  useEffect(() => {
    setActiveIdx(0);
  }, [queryText]);

  const handleListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      filtered[activeIdx].action();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ar' ? 'البحث السريع والأوامر' : 'Command Palette'}
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.16}}
          onClick={() => setOpen(false)}
          className="no-print fixed inset-0 z-[70] flex items-start justify-center bg-black/65 px-3 pt-3 backdrop-blur-sm sm:px-4 sm:pt-[12vh]"
        >
          <motion.div
            initial={{opacity: 0, y: -12, scale: 0.97}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: -8, scale: 0.97}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#6366F1]/35 bg-[#121A33] shadow-2xl shadow-black/60"
          >
            {/* Search Input */}
            <div className="flex items-center gap-3 border-b border-[#6366F1]/18 px-4 py-3.5">
              <Search className="h-4.5 w-4.5 shrink-0 text-[#22D3EE]" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                onKeyDown={handleListKeyDown}
                placeholder={
                  lang === 'ar'
                    ? 'ابحث عن قسم، مشروع، حجز موعد، PDF، أو تغيير الوضع...'
                    : 'Jump to section, project, booking, PDF, or toggle theme...'
                }
                className="w-full bg-transparent text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-[70dvh] overflow-y-auto p-2 sm:max-h-[58vh]">
              {filtered.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#94A3B8]">
                  {lang === 'ar' ? 'لا توجد نتائج مطابقة.' : 'No matching commands found.'}
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {filtered.map((item, idx) => {
                    const prevGroup = idx > 0 ? filtered[idx - 1].group : '';
                    const showGroup = item.group !== prevGroup;
                    const active = idx === activeIdx;
                    return (
                      <React.Fragment key={item.id}>
                        {showGroup && (
                          <li className="px-3 pb-1 pt-2.5 text-[11px] font-semibold text-[#94A3B8]">
                            {item.group}
                          </li>
                        )}
                        <li>
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIdx(idx)}
                            onClick={item.action}
                            className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#1B2547] text-[#F1F5F9]'
                                : 'text-[#CBD5E1] hover:bg-[#1B2547]/60'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#6366F1]/20 bg-[#0B1020]">
                                {item.icon}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium">{item.label}</p>
                                {item.subtitle && (
                                  <p className="truncate text-xs text-[#94A3B8]">
                                    {item.subtitle}
                                  </p>
                                )}
                              </div>
                            </div>
                            <GoArrow
                              className={`h-3.5 w-3.5 shrink-0 transition-opacity ${
                                active ? 'opacity-100 text-[#22D3EE]' : 'opacity-0'
                              }`}
                            />
                          </button>
                        </li>
                      </React.Fragment>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Footer Hints */}
            <div className="flex items-center justify-between border-t border-[#6366F1]/18 bg-[#0B1020]/50 px-4 py-2 text-[11px] text-[#94A3B8]">
              <span className="sm:hidden">
                {lang === 'ar'
                  ? `${filtered.length} نتيجة — اضغط للفتح السريع`
                  : `${filtered.length} results — tap to jump`}
              </span>
              <span className="hidden sm:inline">
                {lang === 'ar'
                  ? '↑↓ للتنقل · Enter للفتح · Esc للإغلاق'
                  : '↑↓ navigate · Enter open · Esc close'}
              </span>
              <span dir="ltr" className="hidden font-mono text-[#22D3EE] sm:inline">
                Ctrl + K
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

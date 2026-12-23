import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {collection, doc, limit, onSnapshot, orderBy, query, where} from 'firebase/firestore';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  CheckCircle2,
  Database,
  ExternalLink,
  Copy,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  MailCheck,
  Pencil,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {SITE_CONFIG, UI_TEXT} from '../data/portfolioData';
import {auth, db, isPermissionDeniedError} from '../lib/firebase';
import {
  createProjectAdmin,
  deleteProjectAdmin,
  fetchAllProjectsAdmin,
  reorderProjectsAdmin,
  updateProjectAdmin,
  type FirestoreProject,
  type ProjectDraftInput,
} from '../lib/portfolioService';
import {
  getAdminSoundEnabled,
  playAdminNotificationSound,
  setAdminSoundEnabled,
  unlockNotificationSound,
} from '../lib/adminNotifications';
import {resetAllAdminData} from '../lib/adminReset';
import {deleteSupportTicketAdmin} from '../lib/supportService';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {ProjectEditorModal} from '../components/admin/ProjectEditorModal';
import {SiteSettingsTab} from '../components/admin/SiteSettingsTab';
import {PaymentAdminTab} from '../components/admin/PaymentAdminTab';
import {WhatsAppAdminTab} from '../components/admin/WhatsAppAdminTab';
import {UsersAdminTab} from '../components/admin/UsersAdminTab';
import {SupportAdminTab} from '../components/admin/SupportAdminTab';
import {TestimonialsAdminTab} from '../components/admin/TestimonialsAdminTab';
import {CustomRequestsAdminTab} from '../components/admin/CustomRequestsAdminTab';
import {BookingsAdminTab} from '../components/admin/BookingsAdminTab';
import {PromoCodesAdminTab} from '../components/admin/PromoCodesAdminTab';
import {AnalyticsAdminTab} from '../components/admin/AnalyticsAdminTab';
import {TeamAdminTab} from '../components/admin/TeamAdminTab';
import {
  ROLE_META,
  logTeamAction,
  normalizeEmailKey,
  resolveTeamAccess,
  type AdminTabKey,
  type TeamActor,
  type TeamMemberDoc,
} from '../lib/teamService';
import firebaseConfig from '../../firebase-applet-config.json';

type AuthGateStatus = 'loading' | 'signed-out' | 'unverified' | 'denied' | 'authorized';

export const AdminPage: React.FC = () => {
  const {lang, toggleLang} = useLanguage();
  const {settings, paymentSettings, reloadSettings, reloadPaymentSettings} = useSiteData();

  const [user, setUser] = useState<User | null>(null);
  const [gateStatus, setGateStatus] = useState<AuthGateStatus>('loading');
  const [teamActor, setTeamActor] = useState<TeamActor | null>(null);
  const [accessInactive, setAccessInactive] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTabKey>('projects');
  const roleMeta = teamActor ? ROLE_META[teamActor.role] : null;
  const canTab = (tab: AdminTabKey) => Boolean(roleMeta?.allowedTabs.includes(tab));

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginMessage, setLoginMessage] = useState<{
    type: 'error' | 'info';
    text: string;
    code?: string;
    unauthorizedDomain?: string;
  } | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  // Admin workspace state
  const [projects, setProjects] = useState<FirestoreProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<FirestoreProject | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FirestoreProject | null>(null);

  // Live notification badges & sound
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => getAdminSoundEnabled());
  const [badges, setBadges] = useState({
    payments: 0,
    support: 0,
    customRequests: 0,
    bookings: 0,
  });
  const [liveToast, setLiveToast] = useState<{
    tab: 'payments' | 'support' | 'customRequests' | 'bookings';
    text: string;
  } | null>(null);

  // Full data reset Danger Zone state
  const [resetOpen, setResetOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetIncludeProjects, setResetIncludeProjects] = useState(false);
  const [resetting, setResetting] = useState(false);

  const langRef = useRef(lang);
  langRef.current = lang;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Keep /admin out of search engine indexes
  useEffect(() => {
    document.title = lang === 'ar' ? 'لوحة الإدارة | محمد رامي' : 'Admin Dashboard | Mohamed Rami';
    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.setAttribute('name', 'robots');
      document.head.appendChild(robotsMeta);
    }
    const previous = robotsMeta.getAttribute('content');
    robotsMeta.setAttribute('content', 'noindex, nofollow');
    return () => {
      if (previous) robotsMeta?.setAttribute('content', previous);
      else robotsMeta?.remove();
    };
  }, [lang]);

  const verifyAdminAndLoad = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) {
      setGateStatus('unverified');
      return;
    }

    setLoadingProjects(true);
    setAccessInactive(false);
    try {
      const access = await resolveTeamAccess(firebaseUser);
      if (!access.authorized || !access.actor) {
        setTeamActor(null);
        setAccessInactive(Boolean(access.inactive));
        setProjects([]);
        setGateStatus('denied');
        return;
      }

      setTeamActor(access.actor);
      const allowed = ROLE_META[access.actor.role].allowedTabs;
      setActiveTab((prev) => (allowed.includes(prev) ? prev : allowed[0]));

      if (allowed.includes('projects')) {
        try {
          const list = await fetchAllProjectsAdmin();
          setProjects(list);
        } catch {
          setFeedback({
            type: 'error',
            text:
              langRef.current === 'ar'
                ? 'تعذر تحميل المشاريع من Firestore.'
                : 'Could not load projects from Firestore.',
          });
        }
      } else {
        setProjects([]);
      }
      setGateStatus('authorized');
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        setTeamActor(null);
        setGateStatus('denied');
      } else {
        setGateStatus('denied');
      }
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setTeamActor(null);
        setAccessInactive(false);
        setProjects([]);
        setGateStatus('signed-out');
        return;
      }
      void verifyAdminAndLoad(firebaseUser);
    });
    return unsubscribe;
  }, [verifyAdminAndLoad]);

  // Real-time access sync for non-owner team members:
  // instantly pauses, deletes, reactivates, or switches role/tabs with zero refresh!
  useEffect(() => {
    if (!user || !user.emailVerified || !user.email) return;
    if (gateStatus !== 'authorized' && !(gateStatus === 'denied' && accessInactive)) return;
    if (teamActor?.role === 'owner') return;

    const emailKey = normalizeEmailKey(user.email);
    if (!emailKey) return;

    const unsub = onSnapshot(
      doc(db, 'teamMembers', emailKey),
      (snap) => {
        if (!snap.exists()) {
          // Member removed by owner — revoke immediately
          setTeamActor(null);
          setAccessInactive(false);
          setProjects([]);
          setBadges({payments: 0, support: 0, customRequests: 0, bookings: 0});
          setGateStatus('denied');
          return;
        }
        const data = snap.data() as Omit<TeamMemberDoc, 'id'>;
        if (!data.active) {
          // Member paused by owner — lock out immediately
          setTeamActor(null);
          setAccessInactive(true);
          setProjects([]);
          setBadges({payments: 0, support: 0, customRequests: 0, bookings: 0});
          setGateStatus('denied');
          return;
        }
        if (
          data.role === 'manager' ||
          data.role === 'support' ||
          data.role === 'developer'
        ) {
          const nextName = data.name || user.displayName?.trim() || emailKey;
          const prevRole = teamActor?.role;
          const wasPaused = gateStatus === 'denied' && accessInactive;
          setTeamActor((prev) => {
            if (prev && prev.role === data.role && prev.name === nextName) return prev;
            return {email: emailKey, name: nextName, role: data.role};
          });
          const allowed = ROLE_META[data.role].allowedTabs;
          setActiveTab((prev) => (allowed.includes(prev) ? prev : allowed[0]));
          if (wasPaused) {
            setAccessInactive(false);
            setGateStatus('authorized');
            if (soundEnabledRef.current) playAdminNotificationSound();
            setLiveToast({
              tab: (allowed[0] as 'payments' | 'support' | 'customRequests' | 'bookings') || 'support',
              text:
                langRef.current === 'ar'
                  ? 'تمت إعادة تفعيل حسابك من قِبل المالك!'
                  : 'Your team account has been reactivated by the owner!',
            });
          } else if (prevRole && prevRole !== data.role) {
            if (soundEnabledRef.current) playAdminNotificationSound();
            setFeedback({
              type: 'success',
              text:
                langRef.current === 'ar'
                  ? `تم تحديث صلاحيتك تلقائياً إلى «${ROLE_META[data.role].shortAr}».`
                  : `Your role was updated live to "${ROLE_META[data.role].shortEn}".`,
            });
          }
        }
      },
      () => {},
    );

    return unsub;
  }, [user, gateStatus, accessInactive, teamActor?.role]);

  // Real-time projects list sync for owner, manager, and developer
  useEffect(() => {
    if (gateStatus !== 'authorized' || !teamActor) return;
    if (!ROLE_META[teamActor.role].allowedTabs.includes('projects')) return;

    const unsub = onSnapshot(
      query(collection(db, 'projects'), orderBy('order', 'asc'), limit(100)),
      (snap) => {
        setProjects(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FirestoreProject, 'id'>),
          })),
        );
        setLoadingProjects(false);
      },
      () => {},
    );

    return unsub;
  }, [gateStatus, teamActor]);

  // Close confirmation modals with Escape key
  useEffect(() => {
    if (!deleteTarget && !resetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!resetting) setResetOpen(false);
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, resetOpen, resetting]);

  // Real-time role-scoped authenticated listeners for live notifications + sound + tab badges
  useEffect(() => {
    if (gateStatus !== 'authorized' || !teamActor) {
      setBadges({payments: 0, support: 0, customRequests: 0, bookings: 0});
      return;
    }

    const allowed = ROLE_META[teamActor.role].allowedTabs;
    const initialized: Record<string, boolean> = {};
    const prevCounts: Record<string, number> = {};
    let toastTimer: number | null = null;

    const handleCount = (
      key: 'payments' | 'support' | 'customRequests' | 'bookings',
      count: number,
      labelAr: string,
      labelEn: string,
    ) => {
      setBadges((prev) => ({...prev, [key]: count}));
      if (initialized[key] && count > (prevCounts[key] ?? 0)) {
        if (soundEnabledRef.current) playAdminNotificationSound();
        setLiveToast({
          tab: key,
          text:
            langRef.current === 'ar'
              ? `وصل إشعار جديد في قسم ${labelAr} (${count})`
              : `New alert in ${labelEn} (${count})`,
        });
        if (toastTimer) window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => setLiveToast(null), 6500);
      }
      initialized[key] = true;
      prevCounts[key] = count;
    };

    const handledResolved = new Set<string>();
    const unsubs: Array<() => void> = [];

    if (allowed.includes('payments')) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'paymentRequests'), where('status', '==', 'pending')),
          (snap) => handleCount('payments', snap.size, 'بوابات الدفع', 'Payments'),
          () => {},
        ),
      );
    }

    if (allowed.includes('support')) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'supportTickets'), where('status', '==', 'new')),
          (snap) => handleCount('support', snap.size, 'الدعم الفني', 'Support'),
          () => {},
        ),
        onSnapshot(
          query(
            collection(db, 'supportReplies'),
            where('resolutionFeedback', '==', 'resolved'),
            limit(25),
          ),
          (snap) => {
            snap.docs.forEach((d) => {
              if (handledResolved.has(d.id)) return;
              handledResolved.add(d.id);
              void deleteSupportTicketAdmin(d.id)
                .then(() => {
                  if (soundEnabledRef.current) playAdminNotificationSound();
                  setLiveToast({
                    tab: 'support',
                    text:
                      langRef.current === 'ar'
                        ? 'تم حل المشكلة! أكد العميل الحل وتم حذف الطلب تلقائياً من لوحة التحكم.'
                        : 'Issue resolved! Client confirmed and the ticket was auto-deleted.',
                  });
                  if (toastTimer) window.clearTimeout(toastTimer);
                  toastTimer = window.setTimeout(() => setLiveToast(null), 7500);
                  window.dispatchEvent(
                    new CustomEvent('mr:support-ticket-auto-deleted', {detail: d.id}),
                  );
                })
                .catch(() => {
                  handledResolved.delete(d.id);
                });
            });
          },
          () => {},
        ),
      );
    }

    if (allowed.includes('customRequests')) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'customRequests'), where('status', '==', 'new')),
          (snap) => handleCount('customRequests', snap.size, 'طلبات مخصصة', 'Custom Requests'),
          () => {},
        ),
      );
    }

    if (allowed.includes('bookings')) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'bookings'), where('status', '==', 'pending')),
          (snap) => handleCount('bookings', snap.size, 'حجوزات المواعيد', 'Bookings'),
          () => {},
        ),
      );
    }

    return () => {
      if (toastTimer) window.clearTimeout(toastTimer);
      unsubs.forEach((u) => u());
    };
  }, [gateStatus, teamActor]);

  const getAuthErrorCode = (err: unknown): string => {
    if (err && typeof err === 'object' && 'code' in err && typeof err.code === 'string') {
      return err.code;
    }
    return '';
  };

  const handleCopyDomain = async (domain: string) => {
    try {
      await navigator.clipboard.writeText(domain);
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleGoogleLogin = async () => {
    setLoginBusy(true);
    setLoginMessage(null);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({prompt: 'select_account'});
      await signInWithPopup(auth, provider);
    } catch (err) {
      const code = getAuthErrorCode(err);
      console.error('Google Sign-In error:', code, err);
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        const currentHost =
          typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setLoginMessage({
          type: 'error',
          code,
          unauthorizedDomain: currentHost,
          text:
            lang === 'ar'
              ? `الدومين (${currentHost}) غير مضاف في النطاقات المصرح بها (Authorized domains) داخل Firebase Authentication. أضفه من إعدادات Firebase ثم أعد المحاولة.`
              : `The domain (${currentHost}) is not listed in Firebase Authentication Authorized domains. Add it in Firebase Console and try again.`,
        });
        return;
      }
      if (code === 'auth/popup-blocked') {
        setLoginMessage({
          type: 'error',
          code,
          text:
            lang === 'ar'
              ? 'قام المتصفح بحظر نافذة تسجيل الدخول. اسمح بالنوافذ المنبثقة لهذا الموقع وحاول مرة أخرى.'
              : 'The sign-in popup was blocked by your browser. Allow popups for this site and try again.',
        });
        return;
      }
      if (code === 'auth/operation-not-allowed') {
        setLoginMessage({
          type: 'error',
          code,
          text:
            lang === 'ar'
              ? 'تسجيل الدخول عبر Google غير مفعّل في Firebase Console → Authentication → Sign-in method.'
              : 'Google Sign-In is not enabled in Firebase Console → Authentication → Sign-in method.',
        });
        return;
      }
      if (code === 'auth/network-request-failed') {
        setLoginMessage({
          type: 'error',
          code,
          text:
            lang === 'ar'
              ? 'تعذر الاتصال بخدمة تسجيل الدخول. تحقق من الإنترنت أو جرّب إيقاف مانع الإعلانات مؤقتاً.'
              : 'Network error while reaching Google Sign-In. Check your connection or ad blocker.',
        });
        return;
      }
      if (code === 'auth/web-storage-unsupported') {
        setLoginMessage({
          type: 'error',
          code,
          text:
            lang === 'ar'
              ? 'المتصفح يمنع تخزين الجلسة (Cookies / Storage). افتح الرابط في تبويب عادي غير متخفي.'
              : 'Browser storage is blocked. Open this page in a normal window with cookies enabled.',
        });
        return;
      }
      if (code === 'auth/account-exists-with-different-credential') {
        setLoginMessage({
          type: 'error',
          code,
          text:
            lang === 'ar'
              ? 'هذا البريد مسجّل بطريقة دخول مختلفة. جرّب تسجيل الدخول بالبريد وكلمة المرور.'
              : 'An account already exists with this email using a different sign-in method.',
        });
        return;
      }
      setLoginMessage({
        type: 'error',
        code: code || undefined,
        text:
          lang === 'ar'
            ? `تعذر تسجيل الدخول عبر Google${code ? ` (${code})` : ''}. حاول مرة أخرى.`
            : `Unable to sign in with Google${code ? ` (${code})` : ''}. Please try again.`,
      });
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginMessage(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
    } catch (err) {
      const code = getAuthErrorCode(err);
      if (code === 'auth/operation-not-allowed') {
        setLoginMessage({
          type: 'error',
          text:
            lang === 'ar'
              ? 'تسجيل الدخول بالبريد وكلمة المرور غير مفعّل في Firebase حالياً. يمكنك الدخول فوراً عبر زر Google أعلاه، أو تفعيل مزوّد Email/Password من Firebase Console.'
              : 'Email/Password sign-in is not enabled in Firebase yet. Use the Google sign-in button above, or enable Email/Password in Firebase Console.',
        });
      } else if (code === 'auth/too-many-requests') {
        setLoginMessage({
          type: 'error',
          text:
            lang === 'ar'
              ? 'محاولات دخول كثيرة جداً. انتظر قليلاً ثم حاول مرة أخرى.'
              : 'Too many failed attempts. Please wait a moment and try again.',
        });
      } else {
        setLoginMessage({
          type: 'error',
          text:
            lang === 'ar'
              ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
              : 'Invalid email or password.',
        });
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email.trim()) {
      setLoginMessage({
        type: 'error',
        text:
          lang === 'ar'
            ? 'أدخل بريدك الإلكتروني أولاً لإرسال رابط إعادة تعيين كلمة المرور.'
            : 'Enter your email address first to receive a password reset link.',
      });
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setLoginMessage({
        type: 'info',
        text:
          lang === 'ar'
            ? 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.'
            : 'A password reset link has been sent to your email address.',
      });
    } catch {
      setLoginMessage({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر إرسال رابط إعادة التعيين. تحقق من البريد الإلكتروني.'
            : 'Unable to send password reset email. Please verify the address.',
      });
    }
  };

  const handleSendVerification = async () => {
    if (!user) return;
    try {
      await sendEmailVerification(user);
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? 'تم إرسال رابط التفعيل إلى بريدك الإلكتروني. بعد الضغط عليه، اضغط زر "تحقق الآن".'
            : 'Verification link sent to your email. Click it, then press "Recheck Access".',
      });
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر إرسال رابط التفعيل حالياً.'
            : 'Could not send verification email right now.',
      });
    }
  };

  const handleRecheckVerification = async () => {
    if (!user) return;
    await user.reload();
    if (auth.currentUser) {
      setUser(auth.currentUser);
      await verifyAdminAndLoad(auth.currentUser);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setFeedback(null);
    setLoginMessage(null);
  };

  const refreshProjects = async () => {
    const list = await fetchAllProjectsAdmin();
    setProjects(list);
  };

  const handleSaveProject = async (
    projectId: string,
    data: ProjectDraftInput,
    isNew: boolean,
  ) => {
    if (isNew) {
      await createProjectAdmin(projectId, data);
    } else if (editingProject?.createdAt) {
      await updateProjectAdmin(projectId, data, editingProject.createdAt);
    } else {
      await createProjectAdmin(projectId, data);
    }
    await refreshProjects();
    void logTeamAction(
      teamActor,
      isNew ? 'إضافة مشروع جديد' : 'تعديل مشروع',
      data.name.ar || data.slug,
    );
    setFeedback({
      type: 'success',
      text: isNew
        ? lang === 'ar'
          ? 'تمت إضافة المشروع بنجاح.'
          : 'Project created successfully.'
        : lang === 'ar'
          ? 'تم تحديث المشروع بنجاح.'
          : 'Project updated successfully.',
    });
  };

  const handleToggleVisibility = async (proj: FirestoreProject) => {
    if (!proj.createdAt) return;
    setFeedback(null);
    try {
      await updateProjectAdmin(
        proj.id,
        {
          slug: proj.slug,
          order: proj.order,
          published: !proj.published,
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
        },
        proj.createdAt,
      );
      await refreshProjects();
      void logTeamAction(
        teamActor,
        !proj.published ? 'نشر مشروع على الموقع' : 'تحويل مشروع لمسودة',
        proj.name.ar || proj.slug,
      );
      setFeedback({
        type: 'success',
        text: !proj.published
          ? lang === 'ar'
            ? 'تم نشر المشروع على الموقع.'
            : 'Project is now published.'
          : lang === 'ar'
            ? 'تم تحويل المشروع إلى مسودة.'
            : 'Project moved to draft.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر تغيير حالة الظهور.'
            : 'Failed to update project visibility.',
      });
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= projects.length) return;
    const reordered = [...projects];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    setProjects(reordered);

    try {
      await reorderProjectsAdmin(reordered);
      await refreshProjects();
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? 'تم حفظ ترتيب المشاريع.' : 'Project order updated.',
      });
    } catch {
      await refreshProjects();
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر حفظ الترتيب.' : 'Failed to save new order.',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteProjectAdmin(deleteTarget.id);
      const deletedName = deleteTarget.name.ar || deleteTarget.slug;
      setDeleteTarget(null);
      await refreshProjects();
      void logTeamAction(teamActor, 'حذف مشروع نهائياً', deletedName);
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? 'تم حذف المشروع نهائياً.' : 'Project deleted permanently.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر حذف المشروع.' : 'Failed to delete project.',
      });
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setAdminSoundEnabled(next);
    if (next) {
      unlockNotificationSound();
      playAdminNotificationSound();
    }
  };

  const handleFullReset = async () => {
    const normalized = resetConfirmText.trim().toUpperCase();
    if (resetConfirmText.trim() !== 'تصفير' && normalized !== 'RESET') return;
    setResetting(true);
    setFeedback(null);
    try {
      const result = await resetAllAdminData({includeProjects: resetIncludeProjects});
      if (resetIncludeProjects) {
        setProjects([]);
      }
      await refreshProjects();
      setBadges({payments: 0, support: 0, customRequests: 0, bookings: 0});
      setResetOpen(false);
      setResetConfirmText('');
      setResetIncludeProjects(false);
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? `تم تصفير البيانات بالكامل بنجاح (تم حذف ${result.deletedDocs} سجل).`
            : `All selected data has been wiped (${result.deletedDocs} documents deleted).`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر تصفير البيانات. تأكد من صلاحيات حساب المالك.'
            : 'Could not reset data. Please verify owner permissions.',
      });
    } finally {
      setResetting(false);
    }
  };

  // Loading gate
  if (gateStatus === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1020]">
        <Loader2 className="h-8 w-8 animate-spin text-[#6366F1]" aria-label="Loading" />
      </div>
    );
  }

  // Signed out — Login View
  if (gateStatus === 'signed-out') {
    return (
      <div className="flex min-h-screen flex-col bg-[#0B1020] text-[#F1F5F9]">
        <div className="flex items-center justify-between px-6 py-4">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <img
              src="/assets/aistudio/image_5cc226d6.png"
              alt={SITE_CONFIG.name[lang]}
              className="h-9 w-9 rounded-full object-cover ring-1 ring-[#22D3EE]/50 shadow-[0_0_16px_rgba(34,211,238,0.25)]"
            />
            <span className="font-display text-lg font-bold brand-gradient-text">
              {SITE_CONFIG.name[lang]}
            </span>
          </Link>
          <button
            type="button"
            onClick={toggleLang}
            className="h-9 rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-3 text-xs font-semibold text-[#818CF8] hover:border-[#6366F1] cursor-pointer"
          >
            {UI_TEXT.nav.switchLang[lang]}
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center px-4 pb-16">
          <form
            onSubmit={handleLogin}
            className="theme-card w-full max-w-md rounded-2xl p-8 space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#6366F1]/30 bg-[#6366F1]/10 text-[#818CF8]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-[#F1F5F9]">
                  {lang === 'ar' ? 'لوحة الإدارة' : 'Admin Dashboard'}
                </h1>
                <p className="text-xs text-[#94A3B8]">
                  {lang === 'ar' ? 'دخول المالك وفريق العمل' : 'Owner & team sign-in'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loginBusy}
              className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-[#6366F1]/35 bg-[#1B2547] px-4 text-sm font-semibold text-[#F1F5F9] transition-colors hover:border-[#22D3EE]/60 hover:bg-[#1B2547]/80 disabled:opacity-60 cursor-pointer"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>
                {lang === 'ar' ? 'تسجيل الدخول بحساب Google' : 'Continue with Google'}
              </span>
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-[#6366F1]/20" />
              <span className="text-xs text-[#94A3B8]">
                {lang === 'ar' ? 'أو بالبريد الإلكتروني' : 'or with email'}
              </span>
              <div className="h-px flex-1 bg-[#6366F1]/20" />
            </div>

            <div>
              <label
                htmlFor="admin-email"
                className="mb-1.5 block text-sm font-medium text-[#E2E8F0]"
              >
                {lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
              </label>
              <input
                id="admin-email"
                type="email"
                dir="ltr"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-4 text-sm text-[#F1F5F9] focus:border-[#6366F1] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-sm font-medium text-[#E2E8F0]"
              >
                {lang === 'ar' ? 'كلمة المرور' : 'Password'}
              </label>
              <input
                id="admin-password"
                type="password"
                dir="ltr"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-4 text-sm text-[#F1F5F9] focus:border-[#6366F1] focus:outline-none"
              />
            </div>

            {loginMessage && (
              <div
                role="alert"
                className={`space-y-2 rounded-lg border px-3.5 py-2.5 text-xs ${
                  loginMessage.type === 'error'
                    ? 'border-red-500/40 bg-red-950/30 text-red-300'
                    : 'border-[#6366F1]/40 bg-[#1B2547] text-[#818CF8]'
                }`}
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="leading-relaxed">{loginMessage.text}</span>
                </div>
                {loginMessage.unauthorizedDomain && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 ps-6">
                    <button
                      type="button"
                      onClick={() => void handleCopyDomain(loginMessage.unauthorizedDomain!)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-red-400/35 bg-red-950/40 px-2.5 text-[11px] font-medium text-red-100 hover:bg-red-900/40 cursor-pointer"
                    >
                      {copiedDomain ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>
                        {copiedDomain
                          ? lang === 'ar'
                            ? 'تم النسخ'
                            : 'Copied'
                          : lang === 'ar'
                            ? 'نسخ الدومين'
                            : 'Copy domain'}
                      </span>
                    </button>
                    <a
                      href={`https://console.firebase.google.com/project/${encodeURIComponent(firebaseConfig.projectId)}/authentication/settings`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-[#22D3EE]/40 bg-[#0B1020] px-2.5 text-[11px] font-medium text-[#22D3EE] hover:border-[#22D3EE]"
                    >
                      <span>{lang === 'ar' ? 'فتح إعدادات Firebase' : 'Open Firebase Settings'}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg brand-gradient-bg text-sm font-semibold text-[#F1F5F9] disabled:opacity-60 cursor-pointer"
            >
              {loginBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetPassword}
              className="w-full text-center text-xs text-[#6366F1] hover:text-[#818CF8] cursor-pointer"
            >
              {lang === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Email verification required
  if (gateStatus === 'unverified') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1020] px-4 text-[#F1F5F9]">
        <div className="theme-card w-full max-w-md rounded-2xl p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#6366F1]/30 bg-[#6366F1]/10 text-[#818CF8]">
            <MailCheck className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold">
            {lang === 'ar' ? 'تأكيد البريد الإلكتروني مطلوب' : 'Email Verification Required'}
          </h1>
          <p className="text-sm text-[#94A3B8]">
            {lang === 'ar'
              ? 'لحماية لوحة الإدارة، يجب تأكيد بريدك الإلكتروني أولاً قبل الوصول.'
              : 'For security, please verify your email address before accessing the admin dashboard.'}
          </p>
          {feedback && (
            <p className="text-xs text-[#818CF8]">{feedback.text}</p>
          )}
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleSendVerification}
              className="h-11 rounded-lg brand-gradient-bg text-sm font-semibold text-[#F1F5F9] cursor-pointer"
            >
              {lang === 'ar' ? 'إرسال رابط التفعيل' : 'Send Verification Email'}
            </button>
            <button
              type="button"
              onClick={handleRecheckVerification}
              className="h-11 rounded-lg border border-[#6366F1]/35 bg-[#121A33] text-sm font-medium text-[#818CF8] cursor-pointer"
            >
              {lang === 'ar' ? 'تم التفعيل — تحقق الآن' : 'I Verified — Recheck'}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="text-xs text-[#94A3B8] hover:text-[#F1F5F9] pt-2 cursor-pointer"
            >
              {lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Unauthorized account denied by Firestore Rules
  if (gateStatus === 'denied') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1020] px-4 text-[#F1F5F9]">
        <div className="theme-card w-full max-w-md rounded-2xl p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-red-500/40 bg-red-950/30 text-red-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#F1F5F9]">
            {lang === 'ar' ? 'وصول غير مصرح به' : 'Access Denied'}
          </h1>
          <p className="text-sm text-[#94A3B8]">
            {accessInactive
              ? lang === 'ar'
                ? 'تم إيقاف هذا الحساب مؤقتاً من قِبل المالك. تواصل مع المالك لإعادة تفعيل صلاحياتك.'
                : 'This team account is currently paused by the owner. Contact the owner to reactivate access.'
              : lang === 'ar'
                ? 'هذا الحساب غير مصرح له بإدارة الموقع. يقتصر الدخول على المالك وأعضاء الفريق المضافين.'
                : 'This account is not authorized to access the admin dashboard. Only the owner and invited team members are permitted.'}
          </p>
          {user?.email && (
            <p
              dir="ltr"
              className="mx-auto inline-block rounded-md border border-[#6366F1]/25 bg-[#0B1020] px-3 py-1 font-mono text-xs text-[#CBD5E1]"
            >
              {user.email}
            </p>
          )}
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleSignOut}
              className="h-11 rounded-lg brand-gradient-bg text-sm font-semibold text-[#F1F5F9] cursor-pointer"
            >
              {lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
            </button>
            <Link to="/" className="text-xs text-[#6366F1] hover:text-[#818CF8] pt-2">
              {UI_TEXT.nav.backHome[lang]}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Authorized Admin Dashboard
  return (
    <div className="min-h-screen bg-[#0B1020] text-[#F1F5F9]">
      {/* Admin top bar */}
      <header className="sticky top-0 z-30 border-b border-[#6366F1]/20 bg-[#0B1020]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <img
              src="/assets/aistudio/image_5cc226d6.png"
              alt={SITE_CONFIG.name[lang]}
              className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-[#22D3EE]/50 shadow-[0_0_16px_rgba(34,211,238,0.25)] sm:h-9 sm:w-9"
            />
            <span className="truncate font-display text-sm font-bold brand-gradient-text sm:text-lg">
              {SITE_CONFIG.name[lang]}
            </span>
            <span className="hidden text-xs text-[#94A3B8] whitespace-nowrap sm:inline">
              {lang === 'ar' ? 'لوحة الإدارة' : 'Admin'}
            </span>
            {teamActor && roleMeta && (
              <span
                className={`hidden rounded-md border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap md:inline ${roleMeta.badgeClass}`}
              >
                {teamActor.name} · {roleMeta[lang === 'ar' ? 'shortAr' : 'shortEn']}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleToggleSound}
              title={
                soundEnabled
                  ? lang === 'ar'
                    ? 'إيقاف صوت الإشعارات'
                    : 'Mute notification sound'
                  : lang === 'ar'
                    ? 'تشغيل صوت الإشعارات'
                    : 'Enable notification sound'
              }
              aria-label={
                soundEnabled
                  ? lang === 'ar'
                    ? 'إيقاف صوت الإشعارات'
                    : 'Mute notifications'
                  : lang === 'ar'
                    ? 'تشغيل صوت الإشعارات'
                    : 'Enable notifications'
              }
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#6366F1]/30 bg-[#121A33] text-[#22D3EE] hover:border-[#22D3EE] cursor-pointer"
            >
              {soundEnabled ? (
                <Bell className="h-4 w-4" aria-hidden="true" />
              ) : (
                <BellOff className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
              )}
              {badges.payments + badges.support + badges.customRequests + badges.bookings > 0 && (
                <span className="absolute -top-1.5 -end-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white tabular-nums">
                  {badges.payments + badges.support + badges.customRequests + badges.bookings}
                </span>
              )}
            </button>
            {roleMeta?.canResetData && (
              <button
                type="button"
                onClick={() => {
                  setResetConfirmText('');
                  setResetIncludeProjects(false);
                  setResetOpen(true);
                }}
                title={lang === 'ar' ? 'تصفير البيانات بالكامل' : 'Reset All Data'}
                aria-label={lang === 'ar' ? 'تصفير البيانات بالكامل' : 'Reset All Data'}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-950/25 px-2.5 text-xs font-medium text-red-300 hover:bg-red-950/45 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">
                  {lang === 'ar' ? 'تصفير' : 'Reset'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleLang}
              className="h-9 rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-3 text-xs font-semibold text-[#818CF8] hover:border-[#6366F1] cursor-pointer"
            >
              {UI_TEXT.nav.switchLang[lang]}
            </button>
            <Link
              to="/"
              target="_blank"
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/25 bg-[#121A33] px-3 text-xs font-medium text-[#E2E8F0] hover:border-[#6366F1] sm:inline-flex"
            >
              <span>{lang === 'ar' ? 'عرض الموقع' : 'View Site'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label={lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
              title={lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-red-500/30 bg-red-950/20 text-xs font-medium text-red-300 transition-colors hover:border-red-400/60 hover:bg-red-950/40 cursor-pointer sm:w-auto sm:px-3"
            >
              <LogOut className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                {lang === 'ar' ? 'خروج' : 'Sign Out'}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Workspace tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex w-full max-w-full flex-nowrap gap-1 overflow-x-auto rounded-lg border border-[#6366F1]/18 bg-[#121A33] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:w-auto sm:flex-wrap">
            {canTab('projects') && (
              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className={`h-9 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'projects'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#94A3B8] hover:text-[#818CF8]'
                }`}
              >
                {lang === 'ar' ? `المشاريع (${projects.length})` : `Projects (${projects.length})`}
              </button>
            )}
            {canTab('payments') && (
              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'payments'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#94A3B8] hover:text-[#818CF8]'
                }`}
              >
                <span>{lang === 'ar' ? 'بوابات الدفع' : 'Payments'}</span>
                {badges.payments > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white tabular-nums">
                    {badges.payments}
                  </span>
                )}
              </button>
            )}
            {canTab('whatsapp') && (
              <button
                type="button"
                onClick={() => setActiveTab('whatsapp')}
                className={`h-9 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'whatsapp'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#94A3B8] hover:text-[#818CF8]'
                }`}
              >
                {lang === 'ar' ? 'رسائل واتساب' : 'WhatsApp'}
              </button>
            )}
            {canTab('support') && (
              <button
                type="button"
                onClick={() => setActiveTab('support')}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'support'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#94A3B8] hover:text-[#22D3EE]'
                }`}
              >
                <span>{lang === 'ar' ? 'الدعم الفني' : 'Support'}</span>
                {badges.support > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white tabular-nums">
                    {badges.support}
                  </span>
                )}
              </button>
            )}
            {canTab('customRequests') && (
              <button
                type="button"
                onClick={() => setActiveTab('customRequests')}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'customRequests'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#94A3B8] hover:text-[#22D3EE]'
                }`}
              >
                <span>{lang === 'ar' ? 'طلبات مخصصة' : 'Custom Requests'}</span>
                {badges.customRequests > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white tabular-nums">
                    {badges.customRequests}
                  </span>
                )}
              </button>
            )}
            {canTab('testimonials') && (
              <button
                type="button"
                onClick={() => setActiveTab('testimonials')}
                className={`h-9 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'testimonials'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#94A3B8] hover:text-amber-300'
                }`}
              >
                {lang === 'ar' ? 'آراء العملاء' : 'Testimonials'}
              </button>
            )}
            {canTab('users') && (
              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className={`h-9 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'users'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#94A3B8] hover:text-[#818CF8]'
                }`}
              >
                {lang === 'ar' ? 'العملاء المسجلون' : 'Clients'}
              </button>
            )}
            {canTab('packages') && (
              <button
                type="button"
                onClick={() => setActiveTab('packages')}
                className={`h-9 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'packages'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#22D3EE] hover:text-[#F1F5F9]'
                }`}
              >
                {lang === 'ar' ? 'الباقات والخصومات' : 'Packages & Discounts'}
              </button>
            )}
            {canTab('bookings') && (
              <button
                type="button"
                onClick={() => setActiveTab('bookings')}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'bookings'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#22D3EE] hover:text-[#F1F5F9]'
                }`}
              >
                <span>{lang === 'ar' ? 'حجوزات المواعيد' : 'Bookings'}</span>
                {badges.bookings > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white tabular-nums">
                    {badges.bookings}
                  </span>
                )}
              </button>
            )}
            {canTab('promoCodes') && (
              <button
                type="button"
                onClick={() => setActiveTab('promoCodes')}
                className={`h-9 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'promoCodes'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-emerald-300 hover:text-[#F1F5F9]'
                }`}
              >
                {lang === 'ar' ? 'أكواد الخصم' : 'Promo Codes'}
              </button>
            )}
            {canTab('analytics') && (
              <button
                type="button"
                onClick={() => setActiveTab('analytics')}
                className={`h-9 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'analytics'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#22D3EE] hover:text-[#F1F5F9]'
                }`}
              >
                {lang === 'ar' ? 'التحليلات' : 'Analytics'}
              </button>
            )}
            {canTab('team') && (
              <button
                type="button"
                onClick={() => setActiveTab('team')}
                className={`h-9 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'team'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#22D3EE] hover:text-[#F1F5F9]'
                }`}
              >
                {lang === 'ar' ? 'الفريق والصلاحيات' : 'Team & Roles'}
              </button>
            )}
            {canTab('settings') && (
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className={`h-9 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 ${
                  activeTab === 'settings'
                    ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                    : 'text-[#94A3B8] hover:text-[#818CF8]'
                }`}
              >
                {lang === 'ar' ? 'إعدادات الموقع' : 'Site Settings'}
              </button>
            )}
          </div>

          {activeTab === 'projects' && (
            <button
              type="button"
              onClick={() => {
                setEditingProject(null);
                setEditorOpen(true);
              }}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{lang === 'ar' ? 'إضافة مشروع' : 'Add Project'}</span>
            </button>
          )}
        </div>

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
              feedback.type === 'success'
                ? 'border-[#25D366]/40 bg-[#25D366]/10 text-[#E2E8F0]'
                : 'border-red-500/40 bg-red-950/30 text-red-300'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#25D366]" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="mt-8">
          {activeTab === 'projects' ? (
            loadingProjects ? (
              <div className="flex justify-center py-20">
                <Loader2 className="h-7 w-7 animate-spin text-[#6366F1]" />
              </div>
            ) : projects.length === 0 ? (
              <div className="theme-card rounded-2xl p-10 text-center space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#6366F1]/30 bg-[#6366F1]/10 text-[#818CF8]">
                  <Database className="h-6 w-6" />
                </div>
                <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
                  {lang === 'ar'
                    ? 'لا توجد مشاريع مضافة بعد'
                    : 'No Projects Added Yet'}
                </h2>
                <p className="mx-auto max-w-md text-sm text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'ابدأ بإضافة أول مشروع لك مباشرة من الزر أدناه.'
                    : 'Start by adding your first project directly below.'}
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProject(null);
                      setEditorOpen(true);
                    }}
                    className="inline-flex h-11 items-center gap-2 rounded-lg brand-gradient-bg px-6 text-sm font-semibold text-[#F1F5F9] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>
                      {lang === 'ar' ? 'إضافة أول مشروع' : 'Add First Project'}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {projects.map((proj, index) => (
                  <div
                    key={proj.id}
                    className="theme-card flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-4">
                      <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-[#6366F1]/20 bg-[#0B1020]">
                        {proj.coverImage && (
                          <img
                            src={proj.coverImage}
                            alt={proj.name[lang]}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={
                              proj.published ? 'text-[#25D366] font-medium' : 'text-[#6366F1] font-medium'
                            }
                          >
                            {proj.published
                              ? lang === 'ar'
                                ? 'منشور'
                                : 'Published'
                              : lang === 'ar'
                                ? 'مسودة'
                                : 'Draft'}
                          </span>
                          <span aria-hidden="true" className="text-[#6366F1]/40">
                            ·
                          </span>
                          <span className="text-[#94A3B8]">
                            {UI_TEXT.projects.filters[proj.category][lang]}
                          </span>
                          <span aria-hidden="true" className="text-[#6366F1]/40">
                            ·
                          </span>
                          <span className="tabular-nums text-[#94A3B8]">{proj.year}</span>
                        </div>
                        <h3 className="mt-1 truncate text-base font-bold text-[#F1F5F9]">
                          {proj.name[lang]}
                        </h3>
                        <p className="truncate text-xs text-[#94A3B8]" dir="ltr">
                          /projects/{proj.slug}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMove(index, -1)}
                        aria-label={lang === 'ar' ? 'نقل للأعلى' : 'Move up'}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#6366F1]/25 bg-[#0B1020] text-[#94A3B8] hover:border-[#6366F1] hover:text-[#818CF8] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={index === projects.length - 1}
                        onClick={() => handleMove(index, 1)}
                        aria-label={lang === 'ar' ? 'نقل للأسفل' : 'Move down'}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#6366F1]/25 bg-[#0B1020] text-[#94A3B8] hover:border-[#6366F1] hover:text-[#818CF8] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleVisibility(proj)}
                        title={
                          proj.published
                            ? lang === 'ar'
                              ? 'إخفاء كمسودة'
                              : 'Set as draft'
                            : lang === 'ar'
                              ? 'نشر المشروع'
                              : 'Publish project'
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-xs font-medium text-[#E2E8F0] hover:border-[#6366F1] cursor-pointer"
                      >
                        {proj.published ? (
                          <EyeOff className="h-3.5 w-3.5 text-[#6366F1]" />
                        ) : (
                          <Eye className="h-3.5 w-3.5 text-[#25D366]" />
                        )}
                        <span className="hidden md:inline">
                          {proj.published
                            ? lang === 'ar'
                              ? 'إخفاء'
                              : 'Unpublish'
                            : lang === 'ar'
                              ? 'نشر'
                              : 'Publish'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingProject(proj);
                          setEditorOpen(true);
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#16203D] px-3 text-xs font-medium text-[#818CF8] hover:border-[#6366F1] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>{lang === 'ar' ? 'تعديل' : 'Edit'}</span>
                      </button>

                      {roleMeta?.canDeleteProjects && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(proj)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-500/30 bg-[#0B1020] text-red-400 hover:bg-red-950/30 cursor-pointer"
                          aria-label={lang === 'ar' ? 'حذف' : 'Delete'}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : activeTab === 'payments' ? (
            <PaymentAdminTab
              initialSettings={paymentSettings}
              onSettingsSaved={reloadPaymentSettings}
              teamActor={teamActor}
            />
          ) : activeTab === 'whatsapp' ? (
            <WhatsAppAdminTab />
          ) : activeTab === 'support' ? (
            <SupportAdminTab teamActor={teamActor} />
          ) : activeTab === 'customRequests' ? (
            <CustomRequestsAdminTab teamActor={teamActor} />
          ) : activeTab === 'testimonials' ? (
            <TestimonialsAdminTab />
          ) : activeTab === 'users' ? (
            <UsersAdminTab />
          ) : activeTab === 'bookings' ? (
            <BookingsAdminTab teamActor={teamActor} />
          ) : activeTab === 'promoCodes' ? (
            <PromoCodesAdminTab />
          ) : activeTab === 'analytics' ? (
            <AnalyticsAdminTab />
          ) : activeTab === 'team' ? (
            <TeamAdminTab />
          ) : activeTab === 'packages' ? (
            <SiteSettingsTab
              key="tab-packages"
              initialSettings={settings}
              initialSection="packages"
              onSaved={reloadSettings}
            />
          ) : (
            <SiteSettingsTab
              key="tab-settings"
              initialSettings={settings}
              initialSection="contact"
              onSaved={reloadSettings}
            />
          )}
        </div>
      </main>

      {/* Project Editor Modal */}
      {editorOpen && (
        <ProjectEditorModal
          project={editingProject}
          nextOrder={projects.length}
          onClose={() => {
            setEditorOpen(false);
            setEditingProject(null);
          }}
          onSave={handleSaveProject}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="theme-card w-full max-w-sm rounded-2xl p-6 text-center space-y-4">
            <h3 className="text-lg font-bold text-[#F1F5F9]">
              {lang === 'ar' ? 'تأكيد الحذف' : 'Confirm Deletion'}
            </h3>
            <p className="text-sm text-[#94A3B8]">
              {lang === 'ar'
                ? `هل أنت متأكد من حذف مشروع "${deleteTarget.name.ar}" نهائياً؟`
                : `Are you sure you want to permanently delete "${deleteTarget.name.en}"?`}
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-10 rounded-lg border border-[#6366F1]/30 px-5 text-sm text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="h-10 rounded-lg bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-500 cursor-pointer"
              >
                {lang === 'ar' ? 'نعم، احذف' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Full Data Reset Confirmation Modal */}
      {resetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="theme-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-500/40 bg-red-950/40 text-red-400">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#F1F5F9]">
                    {lang === 'ar' ? 'تصفير البيانات بالكامل' : 'Reset All Data'}
                  </h3>
                  <p className="text-xs text-[#94A3B8]">
                    {lang === 'ar'
                      ? 'إجراء نهائي لا يمكن التراجع عنه'
                      : 'This permanent action cannot be undone'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={resetting}
                onClick={() => setResetOpen(false)}
                className="rounded-lg p-1 text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-[#CBD5E1]">
              {lang === 'ar'
                ? 'سيتم حذف جميع طلبات الدفع، حالات الباقات، تذاكر الدعم، الطلبات المخصصة، حجوزات المواعيد، أكواد الخصم، التقييمات، والإحصائيات.'
                : 'Deletes all payment requests, package statuses, support tickets, custom requests, call bookings, promo codes, testimonials, and analytics.'}
            </p>

            <label className="flex items-center gap-2 rounded-lg border border-red-500/25 bg-red-950/20 px-3 py-2 text-xs text-red-200 cursor-pointer">
              <input
                type="checkbox"
                checked={resetIncludeProjects}
                onChange={(e) => setResetIncludeProjects(e.target.checked)}
                className="h-4 w-4 accent-red-500"
              />
              <span>
                {lang === 'ar'
                  ? 'حذف جميع المشاريع أيضاً'
                  : 'Also delete all portfolio projects'}
              </span>
            </label>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                {lang === 'ar'
                  ? 'للتأكيد، اكتب كلمة "تصفير" بالأسفل:'
                  : 'Type "RESET" below to confirm:'}
              </label>
              <input
                type="text"
                autoComplete="off"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                className="h-10 w-full rounded-lg border border-red-500/40 bg-[#0B1020] px-3 text-sm text-[#F1F5F9] focus:border-red-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setResetOpen(false)}
                className="h-10 rounded-lg border border-[#6366F1]/30 px-4 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={
                  resetting ||
                  (resetConfirmText.trim() !== 'تصفير' &&
                    resetConfirmText.trim().toUpperCase() !== 'RESET')
                }
                onClick={() => void handleFullReset()}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-40 cursor-pointer"
              >
                {resetting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  {lang === 'ar' ? 'تصفير البيانات نهائياً' : 'Permanently Reset Data'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Incoming Admin Notification Toast */}
      {liveToast && (
        <div
          role="status"
          className="fixed bottom-5 start-5 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-[#22D3EE]/50 bg-[#121A33]/98 px-4 py-3 text-xs text-[#F1F5F9] shadow-2xl shadow-black/60 backdrop-blur-md"
        >
          <Bell className="h-4 w-4 shrink-0 text-[#22D3EE]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              setActiveTab(liveToast.tab);
              setLiveToast(null);
            }}
            className="flex-1 text-start font-medium hover:text-[#22D3EE] cursor-pointer"
          >
            {liveToast.text}
          </button>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export default AdminPage;

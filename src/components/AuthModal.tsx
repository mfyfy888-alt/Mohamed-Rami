import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  User as UserIcon,
  X,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import {auth} from '../lib/firebase';
import {syncClientProfile} from '../lib/userProfileService';
import {useClientAuth} from '../context/ClientAuthContext';
import {useLanguage} from '../context/LanguageContext';

type AuthMode = 'signin' | 'signup' | 'reset';

function GoogleMark({className = 'h-4 w-4'}: {className?: string}) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.05 21.2 7.24 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.02 14.03a7.17 7.17 0 0 1 0-4.06V6.83H1.01a12 12 0 0 0 0 10.34l4.01-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.83c1.79 0 3.4.62 4.67 1.83l3.5-3.5C18.07 1.19 15.3 0 12 0 7.24 0 3.05 2.8 1.01 6.83l4.01 3.14C6 7.02 8.75 4.83 12 4.83z"
      />
    </svg>
  );
}

export const AuthModal: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const {isAuthModalOpen, authModalReason, closeAuthModal} = useClientAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDomain, setErrorDomain] = useState<string | null>(null);
  const [errorConsoleUrl, setErrorConsoleUrl] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const BackIcon = isRTL ? ArrowRight : ArrowLeft;
  const projectId = (firebaseConfig as {projectId?: string}).projectId || '';
  const authSettingsUrl = projectId
    ? `https://console.firebase.google.com/project/${projectId}/authentication/settings`
    : 'https://console.firebase.google.com';
  const authProvidersUrl = projectId
    ? `https://console.firebase.google.com/project/${projectId}/authentication/providers`
    : 'https://console.firebase.google.com';

  useEffect(() => {
    if (!isAuthModalOpen) {
      setMode('signin');
      setError(null);
      setErrorDomain(null);
      setResetSent(false);
      setPassword('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAuthModalOpen, closeAuthModal]);

  const mapAuthError = (err: unknown): string | null => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as {code: unknown}).code)
        : '';

    setErrorDomain(null);
    setErrorConsoleUrl(null);

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return null;
    }
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      setErrorDomain(host);
      setErrorConsoleUrl(authSettingsUrl);
      return lang === 'ar'
        ? `هذا النطاق (${host}) غير مضاف بعد في إعدادات Firebase Authentication → Authorized domains.`
        : `This domain (${host}) is not authorized in Firebase Authentication → Authorized domains yet.`;
    }
    if (code === 'auth/popup-blocked') {
      return lang === 'ar'
        ? 'تم حظر نافذة تسجيل الدخول المنبثقة على هذا المتصفح. اسمح بالنوافذ المنبثقة، أو استخدم تسجيل الدخول بالبريد وكلمة السر بالأسفل.'
        : 'Sign-in popup was blocked. Allow popups or sign in with email & password below.';
    }
    if (code === 'auth/operation-not-supported-in-this-environment') {
      return lang === 'ar'
        ? 'هذا المتصفح الداخلي لا يدعم نوافذ Google المنبثقة. افتح الموقع في Chrome أو Safari أو سجّل الدخول بالبريد وكلمة السر بالأسفل.'
        : 'This embedded browser does not support Google popups. Open in Chrome/Safari or use email & password below.';
    }
    if (code === 'auth/operation-not-allowed') {
      setErrorConsoleUrl(authProvidersUrl);
      return lang === 'ar'
        ? 'طريقة تسجيل الدخول هذه غير مفعّلة حالياً في Firebase Console → Authentication → Sign-in method. فعّل مزود Email/Password و Google.'
        : 'This sign-in method is not enabled in Firebase Console → Authentication → Sign-in method.';
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      return lang === 'ar'
        ? 'البريد الإلكتروني أو كلمة السر غير صحيحة. يمكنك استخدام زر "نسيت كلمة السر؟" لاستعادتها.'
        : 'Invalid email or password. Use "Forgot password?" to reset it.';
    }
    if (code === 'auth/user-disabled') {
      return lang === 'ar'
        ? 'تم تعطيل هذا الحساب. تواصل مع إدارة الموقع للمساعدة.'
        : 'This account has been disabled.';
    }
    if (code === 'auth/email-already-in-use') {
      return lang === 'ar'
        ? 'هذا البريد مسجل بالفعل. سجّل الدخول أو اضغط "نسيت كلمة السر؟".'
        : 'This email is already registered. Try signing in or resetting your password.';
    }
    if (code === 'auth/weak-password') {
      return lang === 'ar'
        ? 'كلمة السر ضعيفة. يرجى استخدام 6 أحرف على الأقل.'
        : 'Password is too weak. Please use at least 6 characters.';
    }
    if (code === 'auth/invalid-email' || code === 'auth/missing-email') {
      return lang === 'ar'
        ? 'صيغة البريد الإلكتروني غير صحيحة.'
        : 'Please enter a valid email address.';
    }
    if (code === 'auth/too-many-requests') {
      return lang === 'ar'
        ? 'محاولات كثيرة متتالية. انتظر قليلاً ثم حاول مرة أخرى.'
        : 'Too many attempts. Please wait a moment and try again.';
    }
    if (code === 'auth/network-request-failed') {
      return lang === 'ar'
        ? 'تعذر الاتصال بخادم تسجيل الدخول. تأكد من الإنترنت أو جرّب إيقاف مانع الإعلانات مؤقتاً.'
        : 'Network error while contacting the sign-in server. Check your connection or ad blocker.';
    }
    if (code === 'auth/web-storage-unsupported') {
      return lang === 'ar'
        ? 'المتصفح يمنع حفظ بيانات الجلسة. افتح الموقع في متصفح عادي أو فعّل ملفات تعريف الارتباط.'
        : 'Browser storage is blocked. Enable cookies or open in a standard browser tab.';
    }
    if (code === 'auth/account-exists-with-different-credential') {
      return lang === 'ar'
        ? 'هذا البريد مرتبط بطريقة دخول أخرى. جرّب تسجيل الدخول بحساب Google.'
        : 'An account already exists with this email using another sign-in method.';
    }
    if (code === 'auth/internal-error' || code === 'auth/invalid-api-key') {
      return lang === 'ar'
        ? `تعذر إتمام تسجيل الدخول (${code}). جرّب فتح الموقع في Chrome أو Safari أو أعد المحاولة بعد تحديث الصفحة.`
        : `Sign-in failed (${code}). Try opening in Chrome/Safari or refreshing the page.`;
    }
    console.error('[AuthModal] Unexpected auth error:', code, err);
    return lang === 'ar'
      ? `حدث خطأ أثناء العملية${code ? ` (${code})` : ''}. يرجى المحاولة مرة أخرى.`
      : `Something went wrong${code ? ` (${code})` : ''}. Please try again.`;
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setErrorDomain(null);
    setErrorConsoleUrl(null);
    setResetSent(false);
    setGoogleBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({prompt: 'select_account'});
      const result = await signInWithPopup(auth, provider);
      void syncClientProfile(result.user);
      closeAuthModal();
    } catch (err) {
      const msg = mapAuthError(err);
      if (msg) setError(msg);
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorDomain(null);
    setResetSent(false);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال البريد الإلكتروني (Gmail أو غيره).'
          : 'Please enter your email address.',
      );
      return;
    }

    if (mode === 'reset') {
      setBusy(true);
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        setResetSent(true);
      } catch (err) {
        const msg = mapAuthError(err);
        if (msg) setError(msg);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setError(
        lang === 'ar'
          ? 'كلمة السر يجب أن تكون 6 أحرف على الأقل.'
          : 'Password must be at least 6 characters.',
      );
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const cleanName = name.trim().slice(0, 120);
        if (cleanName) {
          await updateProfile(cred.user, {displayName: cleanName});
        }
        void syncClientProfile(cred.user);
      } else {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        void syncClientProfile(cred.user);
      }
      closeAuthModal();
    } catch (err) {
      const msg = mapAuthError(err);
      if (msg) setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyDomain = async () => {
    if (!errorDomain) return;
    try {
      await navigator.clipboard.writeText(errorDomain);
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const fieldClass =
    'h-11 w-full rounded-xl border border-[#6366F1]/25 bg-[#0B1020] px-3.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] transition-colors focus:border-[#22D3EE] focus:outline-none';

  return (
    <AnimatePresence>
      {isAuthModalOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.18}}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAuthModal();
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#050814]/82 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <motion.div
            initial={{opacity: 0, y: 24, scale: 0.98}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 20, scale: 0.98}}
            transition={{duration: 0.24, ease: [0.16, 1, 0.3, 1]}}
            className="relative w-full max-w-md overflow-hidden rounded-t-3xl border border-[#6366F1]/35 bg-[#121A33] shadow-2xl shadow-black/70 sm:rounded-2xl"
          >
            {/* Mobile grab indicator */}
            <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-[#6366F1]/40" />
            </div>

            {/* Header */}
            <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3 sm:px-6 sm:pt-5">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/image_5cc226d6.png"
                  alt=""
                  className="h-10 w-10 rounded-full object-cover ring-1 ring-[#22D3EE]/50 shadow-[0_0_16px_rgba(34,211,238,0.28)]"
                />
                <div>
                  <h2
                    id="auth-modal-title"
                    className="font-display text-lg font-bold text-[#F1F5F9]"
                  >
                    {mode === 'reset'
                      ? lang === 'ar'
                        ? 'استعادة كلمة السر'
                        : 'Reset Password'
                      : mode === 'signup'
                        ? lang === 'ar'
                          ? 'إنشاء حساب جديد'
                          : 'Create Account'
                        : lang === 'ar'
                          ? 'تسجيل الدخول'
                          : 'Sign In'}
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    {mode === 'reset'
                      ? lang === 'ar'
                        ? 'سنرسل لك رابط إعادة التعيين على بريدك'
                        : 'We will email you a password reset link'
                      : lang === 'ar'
                        ? 'سجّل الدخول لحجز الباقات ومتابعة طلباتك'
                        : 'Sign in to book packages and track orders'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeAuthModal}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#94A3B8] transition-colors hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[82svh] overflow-y-auto px-5 pb-6 pt-2 sm:px-6 space-y-4">
              {authModalReason && mode !== 'reset' && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#22D3EE]/30 bg-[#22D3EE]/8 px-3.5 py-2.5 text-xs leading-relaxed text-[#E2E8F0]">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22D3EE]" />
                  <span>{authModalReason}</span>
                </div>
              )}

              {mode !== 'reset' && (
                <>
                  <button
                    type="button"
                    disabled={googleBusy || busy}
                    onClick={() => void handleGoogleSignIn()}
                    className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 text-sm font-bold text-[#0F172A] shadow-md transition-all hover:bg-[#F1F5F9] active:scale-[0.99] disabled:opacity-65 cursor-pointer"
                  >
                    {googleBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#4F46E5]" />
                    ) : (
                      <GoogleMark className="h-5 w-5" />
                    )}
                    <span>
                      {lang === 'ar'
                        ? 'المتابعة بحساب Gmail (Google)'
                        : 'Continue with Gmail (Google)'}
                    </span>
                  </button>

                  <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
                    <span className="h-px flex-1 bg-[#6366F1]/20" />
                    <span>
                      {lang === 'ar' ? 'أو بالبريد الإلكتروني' : 'or with email'}
                    </span>
                    <span className="h-px flex-1 bg-[#6366F1]/20" />
                  </div>
                </>
              )}

              {mode === 'reset' && resetSent ? (
                <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-center space-y-3">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-bold text-[#F1F5F9]">
                    {lang === 'ar'
                      ? 'تم إرسال رابط استعادة كلمة السر'
                      : 'Password reset email sent'}
                  </p>
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">
                    {lang === 'ar'
                      ? `افحص بريدك (${email.trim()}) واتبع الرابط لتعيين كلمة سر جديدة. تفقد مجلد البريد غير المرغوب فيه (Spam) إذا لم تجد الرسالة.`
                      : `Check ${email.trim()} and follow the link to choose a new password. Also check your spam folder.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setResetSent(false);
                      setError(null);
                    }}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#6366F1]/35 bg-[#1B2547] px-4 text-xs font-semibold text-[#F1F5F9] hover:border-[#22D3EE] cursor-pointer"
                  >
                    <BackIcon className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3.5">
                  {mode === 'signup' && (
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                        {lang === 'ar' ? 'الاسم بالكامل' : 'Full Name'}
                      </label>
                      <div className="relative">
                        <UserIcon className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                        <input
                          type="text"
                          value={name}
                          maxLength={120}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={lang === 'ar' ? 'مثال: أحمد محمد' : 'Your full name'}
                          className={`${fieldClass} ps-10`}
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                      {lang === 'ar' ? 'البريد الإلكتروني (Gmail)' : 'Email Address'}
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                      <input
                        type="email"
                        dir="ltr"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@gmail.com"
                        className={`${fieldClass} ps-10 ${lang === 'ar' ? 'text-right' : 'text-left'}`}
                      />
                    </div>
                  </div>

                  {mode !== 'reset' && (
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="text-xs font-medium text-[#CBD5E1]">
                          {lang === 'ar' ? 'كلمة السر' : 'Password'}
                        </label>
                        {mode === 'signin' && (
                          <button
                            type="button"
                            onClick={() => {
                              setMode('reset');
                              setError(null);
                              setResetSent(false);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#22D3EE] transition-opacity hover:opacity-80 cursor-pointer"
                          >
                            <KeyRound className="h-3 w-3" />
                            <span>{lang === 'ar' ? 'نسيت كلمة السر؟' : 'Forgot password?'}</span>
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                        <input
                          type="password"
                          dir="ltr"
                          required
                          autoComplete={
                            mode === 'signup' ? 'new-password' : 'current-password'
                          }
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className={`${fieldClass} ps-10 ${lang === 'ar' ? 'text-right' : 'text-left'}`}
                        />
                      </div>
                    </div>
                  )}

                  {error && (
                    <div
                      role="alert"
                      className="space-y-2 rounded-xl border border-red-500/40 bg-red-950/35 px-3.5 py-2.5 text-xs leading-relaxed text-red-200"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                        <span>{error}</span>
                      </div>
                      {(errorDomain || errorConsoleUrl) && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {errorDomain && (
                            <button
                              type="button"
                              onClick={() => void handleCopyDomain()}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-400/35 bg-red-950/60 px-2.5 text-[11px] font-semibold text-red-100 hover:bg-red-900/50 cursor-pointer"
                            >
                              {copiedDomain ? (
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>{copiedDomain ? (lang === 'ar' ? 'تم النسخ' : 'Copied') : errorDomain}</span>
                            </button>
                          )}
                          {errorConsoleUrl && (
                            <a
                              href={errorConsoleUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-red-500/20 px-2.5 text-[11px] font-semibold text-red-100 hover:bg-red-500/30"
                            >
                              <span>{lang === 'ar' ? 'فتح إعدادات Firebase' : 'Open Firebase'}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || googleBusy}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-4 text-sm font-semibold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/25 transition-opacity hover:opacity-92 disabled:opacity-60 cursor-pointer"
                  >
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {mode === 'reset'
                        ? lang === 'ar'
                          ? 'إرسال رابط إعادة تعيين كلمة السر'
                          : 'Send Password Reset Link'
                        : mode === 'signup'
                          ? lang === 'ar'
                            ? 'إنشاء الحساب والمتابعة'
                            : 'Create Account & Continue'
                          : lang === 'ar'
                            ? 'تسجيل الدخول'
                            : 'Sign In'}
                    </span>
                  </button>
                </form>
              )}

              {/* Footer mode switch */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 border-t border-[#6366F1]/18 pt-3 text-xs text-[#94A3B8]">
                {mode === 'reset' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setError(null);
                      setResetSent(false);
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#818CF8] hover:text-[#22D3EE] cursor-pointer"
                  >
                    <BackIcon className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}</span>
                  </button>
                ) : mode === 'signin' ? (
                  <>
                    <span>{lang === 'ar' ? 'ليس لديك حساب؟' : "Don't have an account?"}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signup');
                        setError(null);
                      }}
                      className="font-semibold text-[#22D3EE] hover:underline cursor-pointer"
                    >
                      {lang === 'ar' ? 'إنشاء حساب جديد' : 'Create one'}
                    </button>
                  </>
                ) : (
                  <>
                    <span>{lang === 'ar' ? 'لديك حساب بالفعل؟' : 'Already have an account?'}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signin');
                        setError(null);
                      }}
                      className="font-semibold text-[#22D3EE] hover:underline cursor-pointer"
                    >
                      {lang === 'ar' ? 'تسجيل الدخول' : 'Sign in'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

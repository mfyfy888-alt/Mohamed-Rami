import React, {useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {Bot, Loader2, MessageSquareText, RotateCcw, Send, Sparkles, X} from 'lucide-react';
import {useLocation} from 'react-router-dom';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {isAdminPathname} from '../lib/adminRoute';
import {
  WORK_QUICK_PROMPTS,
  askWorkAssistant,
  getInstantPromptAnswer,
  type WorkChatMessage,
} from '../lib/workChatService';

function createInitialMessage(lang: 'ar' | 'en'): WorkChatMessage {
  return {
    id: `welcome-${lang}`,
    role: 'assistant',
    text:
      lang === 'ar'
        ? 'أهلاً بك! أنا مساعد محمد رامي الذكي. أستطيع الإجابة فوراً عن المواقع، أنظمة الإدارة المخصصة (عيادات، طلاب، مطاعم، شركات)، طرق الدفع، ومدة التنفيذ.'
        : 'Welcome! I am Mohamed Rami’s smart assistant. Ask me about websites, custom management systems (clinics, schools, restaurants, companies), payment methods, or timelines.',
  };
}

interface WorkAIChatWidgetProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}

export const WorkAIChatWidget: React.FC<WorkAIChatWidgetProps> = ({
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}) => {
  const {lang, isRTL} = useLanguage();
  const {settings, paymentSettings} = useSiteData();
  const {pathname} = useLocation();

  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (onOpenChange) onOpenChange(next);
    else setInternalOpen(next);
  };
  const [messages, setMessages] = useState<WorkChatMessage[]>(() => [
    createInitialMessage(lang),
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id.startsWith('welcome-')
        ? [createInitialMessage(lang)]
        : prev,
    );
  }, [lang]);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages, busy, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (onOpenChange) onOpenChange(false);
        else setInternalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  if (isAdminPathname(pathname)) {
    return null;
  }

  const chatContext = {settings, paymentSettings, lang};

  const handleQuickPrompt = (promptId: string, question: string) => {
    if (busy) return;
    const userMsg: WorkChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: question,
    };
    const botMsg: WorkChatMessage = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      text: getInstantPromptAnswer(promptId, chatContext),
    };
    setMessages((prev) => [...prev, userMsg, botMsg]);
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || busy) return;

    const userMsg: WorkChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const historySnapshot = [...messages, userMsg];
    setMessages(historySnapshot);
    setInput('');
    setBusy(true);

    try {
      const reply = await askWorkAssistant(trimmed, historySnapshot, chatContext);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now() + 1}`,
          role: 'assistant',
          text: reply,
        },
      ]);
    } finally {
      setBusy(false);
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  };

  const handleReset = () => {
    setMessages([createInitialMessage(lang)]);
    setInput('');
  };

  return (
    <>
      {/* Floating Chat Trigger (standalone fallback only) */}
      {!hideTrigger && (
        <AnimatePresence>
          {!open && (
            <motion.button
              type="button"
              initial={{opacity: 0, scale: 0.8, y: 16}}
              animate={{opacity: 1, scale: 1, y: 0}}
              exit={{opacity: 0, scale: 0.8, y: 12}}
              whileHover={{scale: 1.05}}
              whileTap={{scale: 0.95}}
              onClick={() => setOpen(true)}
              aria-label={lang === 'ar' ? 'فتح المساعد الذكي' : 'Open smart assistant'}
              className="fixed bottom-5 start-5 z-40 inline-flex h-12 items-center gap-2 rounded-full border border-[#22D3EE]/45 bg-gradient-to-r from-[#4F46E5] via-[#6366F1] to-[#0891B2] px-4 text-[#F1F5F9] shadow-[0_8px_30px_rgba(99,102,241,0.45)] transition-shadow hover:shadow-[0_10px_34px_rgba(34,211,238,0.4)] cursor-pointer sm:h-13 sm:px-5"
            >
              <span className="relative flex h-6 w-6 items-center justify-center">
                <MessageSquareText className="h-5 w-5" aria-hidden="true" />
                <span className="absolute -top-0.5 -end-0.5 flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22D3EE] opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#22D3EE]" />
                </span>
              </span>
              <span className="hidden text-sm font-semibold whitespace-nowrap sm:inline">
                {lang === 'ar' ? 'المساعد الذكي' : 'AI Assistant'}
              </span>
            </motion.button>
          )}
        </AnimatePresence>
      )}

      {/* Interactive Chat Drawer */}
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-modal="false"
            aria-label={lang === 'ar' ? 'مساعد محمد رامي الذكي' : 'Mohamed Rami Assistant'}
            initial={{opacity: 0, y: 24, scale: 0.94}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 20, scale: 0.95}}
            transition={{type: 'spring', stiffness: 380, damping: 28}}
            className={`fixed bottom-20 end-4 z-50 flex h-[min(560px,calc(100svh-6.5rem))] w-[min(390px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[#6366F1]/40 bg-[#0E152B] shadow-[0_20px_60px_rgba(0,0,0,0.7),0_0_24px_rgba(99,102,241,0.22)] ${
              isRTL ? 'text-right' : 'text-left'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[#6366F1]/25 bg-gradient-to-r from-[#1A2454] via-[#152047] to-[#102642] px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] to-[#22D3EE] text-[#0B1020] shadow-sm">
                  <Bot className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-[#F1F5F9]">
                    {lang === 'ar' ? 'مساعد محمد رامي الذكي' : 'Mohamed Rami Assistant'}
                  </h2>
                  <p className="flex items-center gap-1 text-[11px] text-[#22D3EE]">
                    <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {lang === 'ar' ? 'مخصص لخدمات وأسعار الموقع فقط' : 'Work & services scope only'}
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleReset}
                  title={lang === 'ar' ? 'محادثة جديدة' : 'Reset chat'}
                  aria-label={lang === 'ar' ? 'محادثة جديدة' : 'Reset chat'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-white/10 hover:text-[#22D3EE] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={lang === 'ar' ? 'إغلاق المحادثة' : 'Close chat'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-white/10 hover:text-[#F1F5F9] cursor-pointer"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3 bg-[#0B1020]/70">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <motion.div
                    key={msg.id}
                    initial={{opacity: 0, y: 8}}
                    animate={{opacity: 1, y: 0}}
                    transition={{duration: 0.22}}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line ${
                        isUser
                          ? 'bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white rounded-ee-sm shadow-sm'
                          : 'border border-[#6366F1]/20 bg-[#151F3E] text-[#E2E8F0] rounded-es-sm'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </motion.div>
                );
              })}

              {busy && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-es-sm border border-[#6366F1]/20 bg-[#151F3E] px-3.5 py-2.5 text-xs text-[#94A3B8]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#22D3EE]" />
                    <span>{lang === 'ar' ? 'جاري الرد...' : 'Thinking...'}</span>
                  </div>
                </div>
              )}

              {/* Quick Suggestions */}
              <div className="pt-2">
                <p className="mb-2 text-[11px] font-medium text-[#94A3B8]">
                  {lang === 'ar' ? 'أسئلة سريعة (إجابة فورية):' : 'Quick questions (instant reply):'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {WORK_QUICK_PROMPTS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={busy}
                      onClick={() => handleQuickPrompt(item.id, item.question[lang])}
                      className="rounded-xl border border-[#6366F1]/30 bg-[#121A33] px-2.5 py-1.5 text-[11px] font-medium text-[#C7D2FE] transition-colors hover:border-[#22D3EE]/70 hover:bg-[#1B2547] hover:text-[#22D3EE] disabled:opacity-50 cursor-pointer"
                    >
                      {item.label[lang]}
                    </button>
                  ))}
                </div>
              </div>

              <div ref={endRef} />
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => void handleSend(e)}
              className="border-t border-[#6366F1]/20 bg-[#121A33] p-3"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  maxLength={500}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'اكتب سؤالك عن المواقع أو الأنظمة المخصصة...'
                      : 'Ask about websites or custom systems...'
                  }
                  className="h-10 flex-1 rounded-xl border border-[#6366F1]/25 bg-[#0B1020] px-3.5 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  aria-label={lang === 'ar' ? 'إرسال' : 'Send'}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl brand-gradient-bg text-[#F1F5F9] transition-opacity disabled:opacity-45 cursor-pointer"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-1.5 text-center text-[10px] text-[#64748B]">
                {lang === 'ar'
                  ? 'المساعد يجيب فقط عن استفسارات الموقع والأعمال.'
                  : 'Assistant answers site & project inquiries only.'}
              </p>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
};

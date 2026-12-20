import React, {useRef, useState} from 'react';
import {AlertCircle, CheckCircle2, Loader2, Upload} from 'lucide-react';
import {
  compressImageToWebP,
  formatBytes,
  uploadWebPToStorage,
} from '../../lib/imageUpload';
import {useLanguage} from '../../context/LanguageContext';

interface WebPImageUploaderProps {
  value: string;
  onChange: (url: string) => void;
  folder: string;
  label: string;
  maxWidth?: number;
  aspectClass?: string;
}

export const WebPImageUploader: React.FC<WebPImageUploaderProps> = ({
  value,
  onChange,
  folder,
  label,
  maxWidth = 1400,
  aspectClass = 'aspect-[16/10]',
}) => {
  const {lang} = useLanguage();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<{
    original: string;
    compressed: string;
    width: number;
    height: number;
  } | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setError(null);
    setStats(null);

    try {
      const compressed = await compressImageToWebP(file, {maxWidth, quality: 0.82});
      setStats({
        original: formatBytes(compressed.originalSize),
        compressed: formatBytes(compressed.compressedSize),
        width: compressed.width,
        height: compressed.height,
      });

      try {
        const downloadUrl = await uploadWebPToStorage(
          compressed.blob,
          folder,
          compressed.fileName,
        );
        onChange(downloadUrl);
      } catch (uploadErr) {
        console.error('Storage upload error:', uploadErr);
        setError(
          lang === 'ar'
            ? 'تم ضغط الصورة إلى WebP لكن تعذر رفعها إلى Firebase Storage. تأكد من تفعيل Storage وقواعده في لوحة Firebase، أو الصق رابط الصورة أدناه.'
            : 'Image compressed to WebP, but uploading to Firebase Storage failed. Ensure Storage and its rules are enabled in Firebase Console, or paste a direct image URL below.',
        );
      } finally {
        URL.revokeObjectURL(compressed.previewUrl);
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'UNSUPPORTED_IMAGE_TYPE') {
        setError(
          lang === 'ar'
            ? 'صيغة غير مدعومة. اختر JPG أو PNG أو WebP أو AVIF.'
            : 'Unsupported file type. Please choose JPG, PNG, WebP, or AVIF.',
        );
      } else if (code === 'IMAGE_TOO_LARGE') {
        setError(
          lang === 'ar'
            ? 'حجم الصورة يتجاوز الحد الأقصى (15 ميجابايت).'
            : 'Image exceeds the 15 MB limit.',
        );
      } else {
        setError(
          lang === 'ar'
            ? 'تعذر معالجة الصورة. حاول بصورة أخرى.'
            : 'Could not process this image. Please try another file.',
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-[#E2E8F0]">{label}</label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
        <div
          className={`overflow-hidden rounded-xl border border-[#6366F1]/25 bg-[#0B1020] sm:col-span-5 ${aspectClass}`}
        >
          {value ? (
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs text-[#64748B]">
              {lang === 'ar' ? 'لا توجد صورة بعد' : 'No image selected'}
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-3 sm:col-span-7">
          <div>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#6366F1]/40 bg-[#16203D] px-4 text-xs font-semibold text-[#818CF8] transition-colors hover:border-[#6366F1] hover:bg-[#1B2547] disabled:opacity-60 cursor-pointer"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {busy
                  ? lang === 'ar'
                    ? 'جاري الضغط والرفع...'
                    : 'Compressing & uploading...'
                  : lang === 'ar'
                    ? 'رفع صورة (تحويل تلقائي إلى WebP)'
                    : 'Upload image (auto WebP)'}
              </span>
            </button>
          </div>

          <div>
            <input
              type="text"
              dir="ltr"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'أو الصق رابط الصورة مباشرة (https://...)'
                  : 'Or paste image URL directly (https://...)'
              }
              className="h-10 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none"
            />
          </div>

          {stats && !error && (
            <p className="flex items-center gap-1.5 text-xs text-[#25D366]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span dir="ltr" className="tabular-nums">
                WebP {stats.width}×{stats.height} · {stats.original} → {stats.compressed}
              </span>
            </p>
          )}

          {error && (
            <p className="flex items-start gap-1.5 text-xs text-red-400">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

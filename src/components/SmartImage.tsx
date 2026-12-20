import React, {useState} from 'react';
import {Code2} from 'lucide-react';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  priority?: boolean;
  fallbackTitle?: string;
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt,
  className = 'h-full w-full object-cover',
  wrapperClassName = '',
  priority = false,
  fallbackTitle,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1B2547] via-[#121A33] to-[#0B1020] p-6 text-center ${wrapperClassName}`}
        role="img"
        aria-label={alt}
      >
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[#6366F1]/30 bg-[#6366F1]/10">
          <Code2 className="h-6 w-6 text-[#6366F1]" aria-hidden="true" />
        </div>
        {fallbackTitle && (
          <p className="text-sm font-medium text-[#F1F5F9]">{fallbackTitle}</p>
        )}
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#121A33] ${wrapperClassName}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        onError={() => setFailed(true)}
        className={className}
      />
    </div>
  );
};

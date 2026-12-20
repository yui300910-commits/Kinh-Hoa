import React from 'react';
import { ImageOff, User } from 'lucide-react';

interface PageHeroBannerProps {
  imageSrc: string;
  imageAlt: string;
  kicker?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function PageHeroBanner({
  imageSrc,
  imageAlt,
  kicker,
  title,
  description,
  action,
}: PageHeroBannerProps) {
  return (
    <section className="relative w-full min-h-[200px] sm:min-h-[225px] border border-[#E2DCD0] bg-[#1A1816] overflow-hidden flex items-end">
      <img
        src={imageSrc}
        alt={imageAlt}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-90"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#1A1816]/90 via-[#1A1816]/55 to-[#1A1816]/25"
        aria-hidden="true"
      />
      <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          {kicker && (
            <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#E6CFA6]">
              {kicker}
            </p>
          )}
          <h1 className="font-serif text-3xl sm:text-[2.25rem] leading-tight font-semibold text-white">
            {title}
          </h1>
          {description && (
            <p className="text-sm text-white/85 leading-relaxed">{description}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </section>
  );
}

interface SectionHeaderProps {
  kicker?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function SectionHeader({ kicker, title, description, action }: SectionHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2DCD0]">
      <div className="space-y-1.5 min-w-0">
        {kicker && (
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#856333]">
            {kicker}
          </p>
        )}
        <h1 className="font-serif text-3xl sm:text-[2.15rem] leading-tight font-semibold text-[#1A1816]">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-[#635B52] max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

interface AvatarCircleProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ring?: boolean;
}

const AVATAR_SIZES: Record<NonNullable<AvatarCircleProps['size']>, string> = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

export function AvatarCircle({ src, name, size = 'md', ring = false }: AvatarCircleProps) {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  const initial = (name || '?').trim().charAt(0).toUpperCase();
  const baseClass = `rounded-full overflow-hidden shrink-0 flex items-center justify-center bg-[#EFEBE3] text-[#856333] font-serif font-semibold select-none ${
    AVATAR_SIZES[size]
  } ${ring ? 'ring-2 ring-white shadow-sm' : 'border border-[#D8D0C2]'}`;

  if (!src || failed) {
    return (
      <div className={baseClass} role="img" aria-label={name}>
        {initial !== '?' ? initial : <User className="w-1/2 h-1/2 opacity-65" />}
      </div>
    );
  }

  return (
    <div className={baseClass}>
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover object-top"
      />
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="bg-white border border-[#E2DCD0] py-14 px-6 text-center">
      <div className="mx-auto w-10 h-10 border border-[#E2DCD0] flex items-center justify-center text-[#856333] mb-4 font-serif text-lg">
        空
      </div>
      <h3 className="font-serif text-xl font-medium text-[#1A1816] mb-1.5">{title}</h3>
      <p className="text-sm text-[#70685E] max-w-md mx-auto leading-relaxed mb-5">
        {description}
      </p>
      {action}
    </div>
  );
}

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`bg-[#EFEBE3] flex flex-col items-center justify-center text-[#70685E] select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-5 h-5 mb-1 opacity-60" strokeWidth={1.5} />
        {fallbackLabel && (
          <span className="text-xs px-2 text-center truncate max-w-full">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

interface ToastProps {
  message: string;
  type: 'success' | 'error' | 'info';
  onClose: () => void;
}

export function Toast({ message, type, onClose }: ToastProps) {
  React.useEffect(() => {
    const t = setTimeout(onClose, 4200);
    return () => clearTimeout(t);
  }, [onClose]);

  const borderClass =
    type === 'error'
      ? 'border-[#8B1E2E] bg-[#FDF5F6] text-[#6E1623]'
      : type === 'success'
      ? 'border-[#2E593F] bg-[#F3F8F5] text-[#1D3E2A]'
      : 'border-[#856333] bg-[#F9F6F0] text-[#4D3B20]';

  return (
    <div
      className={`fixed bottom-5 right-5 z-50 max-w-sm border px-4 py-3 text-sm shadow-sm flex items-start gap-3 animate-reveal ${borderClass}`}
      role="status"
    >
      <span className="leading-snug flex-1">{message}</span>
      <button
        type="button"
        onClick={onClose}
        className="text-xs opacity-70 hover:opacity-100 whitespace-nowrap shrink-0 cursor-pointer"
        aria-label="Đóng thông báo"
      >
        Đóng
      </button>
    </div>
  );
}

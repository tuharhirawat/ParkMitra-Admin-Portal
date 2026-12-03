import React, { useState, useEffect } from 'react';
import { ImageOff } from 'lucide-react';

export interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  alt: string;
  fallbackIcon?: React.ReactNode;
  fallbackText?: string;
  hideFallbackText?: boolean;
  isDecorative?: boolean;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackIcon,
  fallbackText,
  hideFallbackText = false,
  isDecorative = false,
  loading = 'lazy',
  ...props
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  // If source is missing or image errored, display fallback placeholder
  if (!src || hasError) {
    const showText = !hideFallbackText && Boolean(fallbackText || (!isDecorative && alt));
    return (
      <div
        className={`bg-[var(--surface-2)] border border-[var(--border)] flex flex-col items-center justify-center text-[var(--text-subtle)] p-2 select-none overflow-hidden ${className}`}
        role={isDecorative ? 'presentation' : 'img'}
        aria-label={isDecorative ? undefined : alt || fallbackText || 'Image unavailable'}
        aria-hidden={isDecorative}
      >
        {fallbackIcon || (
          <ImageOff
            className={`w-5 h-5 opacity-60 ${showText ? 'mb-1' : ''}`}
            aria-hidden="true"
          />
        )}
        {showText && (
          <span className="text-[10px] text-center font-medium line-clamp-1 opacity-70 px-1">
            {fallbackText || alt}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={isDecorative ? '' : alt}
      loading={loading}
      onError={() => setHasError(true)}
      className={className}
      {...props}
    />
  );
};

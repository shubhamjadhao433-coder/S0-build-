import { useState } from 'react';
import { Layers } from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  title?: string;
  className?: string;
  containerClassName?: string;
}

export function ImageWithFallback({
  src,
  alt,
  title,
  className = 'w-full h-full object-cover',
  containerClassName = 'relative overflow-hidden bg-[#0A1026]',
}: ImageWithFallbackProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`${containerClassName} flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#0A1026] via-[#0F1736] to-[#131D42] border border-white/10`}
        role="img"
        aria-label={alt}
      >
        <Layers className="w-8 h-8 text-violet-400 mb-3" strokeWidth={1.5} />
        <p className="text-sm font-medium text-slate-200">{title || alt}</p>
      </div>
    );
  }

  return (
    <div className={containerClassName}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={className}
      />
    </div>
  );
}

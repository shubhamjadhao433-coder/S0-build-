interface BrandMarkProps {
  onClick?: () => void;
  tone?: 'dark' | 'light';
}

export function BrandMark({ onClick, tone = 'dark' }: BrandMarkProps) {
  const textColor = tone === 'dark' ? 'text-white' : 'text-slate-900';

  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-md py-1"
      aria-label="S0 BUILD Home"
    >
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-200 group-hover:scale-105"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="s0build-grad" x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="26" height="26" rx="7" fill="url(#s0build-grad)" />
        <path
          d="M9 10.5L14 7.5L19 10.5V17.5L14 20.5L9 17.5V10.5Z"
          stroke="white"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path d="M14 7.5V14M14 14L19 10.5M14 14L9 10.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className={`font-display text-lg font-bold tracking-tight ${textColor}`}>
        S0 BUILD
      </span>
    </button>
  );
}

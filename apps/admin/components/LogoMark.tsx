// The Q Bolt brand mark (same artwork as brand/icon-b-qbolt.svg), inline so it stays crisp at any size.
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-hidden="true" focusable="false">
      <rect width="120" height="120" rx="28" fill="#111318" />
      <circle cx="56" cy="56" r="28" fill="none" stroke="#FFCC00" strokeWidth="13" />
      <path d="M74 64 L94 64 L82 80 L100 80 L66 108 L76 88 L60 88 Z" fill="#FFCC00" stroke="#111318" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}

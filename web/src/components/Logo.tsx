import { useId } from "react";

/** Original PA crest: navy shield, gold rim, serif monogram with code chevrons. */
export function LogoMark({ size = 40 }: { size?: number }) {
  const uid = useId().replace(/:/g, "");
  const gold = `pa-gold-${uid}`;
  const navy = `pa-navy-${uid}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E7CD7E" />
          <stop offset=".55" stopColor="#C9A227" />
          <stop offset="1" stopColor="#A8851A" />
        </linearGradient>
        <linearGradient id={navy} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1B3778" />
          <stop offset="1" stopColor="#0B1F4B" />
        </linearGradient>
      </defs>
      <path d="M32 3 57 11.5v18.5c0 15.5-10.5 25.5-25 31.5C17.5 55.5 7 45.5 7 30V11.5z" fill={`url(#${navy})`} stroke={`url(#${gold})`} strokeWidth="2.6" />
      <path d="M32 8.5 52 15.3V30c0 12.3-8 20.6-20 25.8C20 50.6 12 42.3 12 30V15.3z" fill="none" stroke="#C9A227" strokeOpacity=".35" strokeWidth="1" />
      <text x="32" y="38" textAnchor="middle" fontFamily="'Playfair Display', Georgia, serif" fontWeight="800" fontSize="21" fill={`url(#${gold})`}>PA</text>
      <path d="M20 45.5l-3.5 3 3.5 3M44 45.5l3.5 3-3.5 3" fill="none" stroke="#C9A227" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M29.5 51.5l5-6" stroke="#C9A227" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="32" cy="17" r="1.6" fill="#C9A227" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={compact ? 34 : 40} />
      <span className="leading-none">
        <span className="block font-serif text-[15px] font-extrabold tracking-wide text-navy-900 dark:text-white">PROGRAMMING ACADEMY</span>
        <span className="mt-0.5 block text-[9.5px] font-bold tracking-[0.28em] text-gold-600 dark:text-gold-400">2.4 INTERNATIONAL</span>
      </span>
    </span>
  );
}

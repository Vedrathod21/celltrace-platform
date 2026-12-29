interface CloudDynastyEmblemProps {
  className?: string;
}

/**
 * Original geometric Cloud Dynasty emblem:
 * sovereign diamond core framed by a celestial orbital meridian and horizon arc.
 */
export function CloudDynastyEmblem({ className = 'h-7 w-7' }: CloudDynastyEmblemProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cd-emblem-silver" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4F3EF" />
          <stop offset="55%" stopColor="#AAB7C8" />
          <stop offset="100%" stopColor="#315D91" />
        </linearGradient>
        <linearGradient id="cd-emblem-gold" x1="12" y1="8" x2="24" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E4CF9F" />
          <stop offset="100%" stopColor="#C8A96B" />
        </linearGradient>
      </defs>

      <circle
        cx="18"
        cy="18"
        r="15"
        stroke="url(#cd-emblem-silver)"
        strokeWidth="0.9"
        strokeOpacity="0.65"
        strokeDasharray="68 12"
        className="cd-emblem-orbit"
      />
      <ellipse
        cx="18"
        cy="18"
        rx="13.5"
        ry="5.5"
        transform="rotate(-24 18 18)"
        stroke="url(#cd-emblem-silver)"
        strokeWidth="0.9"
        strokeOpacity="0.82"
      />
      <path
        d="M18 6.5L23.2 18L18 29.5L12.8 18L18 6.5Z"
        stroke="url(#cd-emblem-gold)"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="18" r="2.1" fill="#F4F3EF" />
    </svg>
  );
}

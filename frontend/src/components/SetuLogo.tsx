export function SetuLogo({
  size = 28,
  variant = 'box',
}: {
  size?: number;
  variant?: 'box' | 'plain';
}) {
  if (variant === 'plain') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-label="Setu"
        className="shrink-0"
      >
        <path
          d="M2.5 17.5V15.5H21.5V17.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="square"
        />
        <path
          d="M4.5 15.5C4.5 9.8 7.8 6.5 12 6.5C16.2 6.5 19.5 9.8 19.5 15.5"
          stroke="#0D9488"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M8.5 15.5V11M12 15.5V7M15.5 15.5V11"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeOpacity="0.65"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-label="Setu"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="7" fill="#141413" />
      <path
        d="M4.5 23V20.5H27.5V23"
        stroke="#FAFAF9"
        strokeWidth="2.4"
        strokeLinecap="square"
      />
      <path
        d="M6.8 20.5C6.8 13.4 10.9 9.2 16 9.2C21.1 9.2 25.2 13.4 25.2 20.5"
        stroke="#14B8A6"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M11.6 20.5V14.8M16 20.5V9.6M20.4 20.5V14.8"
        stroke="#FAFAF9"
        strokeWidth="1.6"
        strokeOpacity="0.72"
      />
    </svg>
  );
}

export function SetuWordmark({
  size = 'md',
  showDevanagari = true,
}: {
  size?: 'sm' | 'md';
  showDevanagari?: boolean;
}) {
  const textClass =
    size === 'sm'
      ? 'text-[15px] tracking-[0.16em]'
      : 'text-[18px] tracking-[0.18em]';

  return (
    <span className="inline-flex items-baseline gap-2 select-none">
      <span
        className={`font-bold uppercase leading-none text-[#151514] ${textClass}`}
        style={{ fontFamily: '"Space Grotesk", sans-serif' }}
      >
        SE<span className="text-[#0F766E]">T</span>U
      </span>
      {showDevanagari && (
        <span className="text-[11px] font-medium text-[#7A7A72] leading-none">
          सेतु
        </span>
      )}
    </span>
  );
}

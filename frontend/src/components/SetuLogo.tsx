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
          d="M4.5 6.8H8.2M15.8 17.2H19.5"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="square"
        />
        <path
          d="M4.5 17.2H11.2C13.4 17.2 14 15.6 12 12C10 8.4 10.6 6.8 12.8 6.8H19.5"
          stroke="#0D9488"
          strokeWidth="2.8"
          strokeLinecap="square"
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
        d="M6.5 9.5H11.2M20.8 22.5H25.5"
        stroke="#FAFAF9"
        strokeWidth="3.3"
        strokeLinecap="square"
      />
      <path
        d="M6.5 22.5H15C17.8 22.5 18.6 20.6 16 16C13.4 11.4 14.2 9.5 17 9.5H25.5"
        stroke="#14B8A6"
        strokeWidth="3.3"
        strokeLinecap="square"
      />
    </svg>
  );
}

type IconProps = { size?: number; className?: string };

export function CowHeadIcon({ size = 24, className }: IconProps) {
  return (
    <svg
      width={size + 8}
      height={size}
      viewBox="0 7 48 35"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M16 11.5c2.4-3 5.2-3.1 8-1.6 2.8-1.5 5.6-1.4 8 1.6" />
      <path d="M16 13.4c-4.1 4.7-5.3-3.7-13.6 2.4-1.2.9 1.4 4 3.2 5 2.9 1.8 5.9 1.6 8.5-.6-.4 3.7 3.4 5.2 3.1 11.5" />
      <path d="M32 13.4c4.1 4.7 5.3-3.7 13.6 2.4 1.2.9-1.4 4-3.2 5-2.9 1.8-5.9 1.6-8.5-.6.4 3.7-3.4 5.2-3.1 11.5" />
      <path d="M19.2 39.4c-5.6-1.5-4.9-8.5.4-8.5h8.8c5.3 0 6 7 .4 8.5M20 35l.9.8m7.1-.8-.9.8" />
      <ellipse cx="18.1" cy="23.3" rx="1.8" ry="1.4" fill="currentColor" stroke="none" />
      <ellipse cx="29.9" cy="23.3" rx="1.8" ry="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ReproductionIcon({ size = 24, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M4.6 18.1C7.2 9.4 14.7 3.6 23.8 3.6c6.8 0 12.9 3.2 16.9 8.3l3.2-1.8v10.6l-9.9-5.2 2.7-1.6a16.8 16.8 0 0 0-13-6.1c-7.8 0-14.4 4.2-17.8 10.9-.5 1-1.7.5-1.3-.6Z" />
      <path d="M43.4 29.9C40.8 38.6 33.3 44.4 24.2 44.4c-6.8 0-12.9-3.2-16.9-8.3l-3.2 1.8V27.3l9.9 5.2-2.7 1.6a16.8 16.8 0 0 0 13 6.1c7.8 0 14.4-4.2 17.8-10.9.5-1 1.7-.5 1.3.6Z" />
    </svg>
  );
}

export function StabulationIcon({ size = 24, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M2 23 19 13l16 9 11 .1-7-4.2L19 13M3.3 22.2v12.7L35 35l10-3.7v-9.2M35 22v13" />
      <path d="M7 34.9v-9h9.5v9m4.2.1v-9.1h9.5V35" />
    </svg>
  );
}

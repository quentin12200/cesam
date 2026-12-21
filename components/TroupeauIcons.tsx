type IconProps = { size?: number; className?: string };

export function CowHeadShape({ compact = false }: { compact?: boolean }) {
  return (
    <>
      <path d="M14 9.5C18 4.5 22 2 28 5.4c3.4-.8 5.6 1.1 7.3 4.4 1 1.9 2.4 2.7 4 2.1 2.6-1.6 5.5-.9 7.4 1.1-1 3.8-3.1 5.5-6.1 5.1-.6 5.2 1.1 10.4 4.3 14.5 2.5 3.2 1.1 7.2-2.7 8.3-3.8 1.1-9 1.7-12.1-.9-4.1-3.3-8.3 1.5-13.2 5.5C8 39.9 2.5 30 10.8 20.5 6.1 20.5 3.3 16.8 2 12.1c4.3-3.1 8.7-3.2 12-1.1 1.3.8 2.4 1.9 3.2 3.1" />
      <path d="M9 13c2.4.4 3.7 2.6 7.3 3.7-1.1 2.1-2.9 3.7-5.5 3.8M36.1 11c2.8 2.1 4.6 4.3 4.5 7.1M15.1 30c1.7 4.4 5.5 5.6 10 7.1 2 .7 3.1 1.5 5 2.9" />
      <path d="M21.3 18.5c2.4-1.5 4.7.1 5 2.5-1.9-.5-3.5-.4-5-2.5Z" fill="currentColor" stroke="none" />
      <path d="m36.6 36.3 1.1 1.1" />
      {!compact && <path d="m43.6 35.8-.6 1" />}
    </>
  );
}

export function CowHeadIcon({ size = 24, className }: IconProps) {
  return (
    <svg
      width={size + 4}
      height={size}
      viewBox="0 2 48 46"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <CowHeadShape />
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

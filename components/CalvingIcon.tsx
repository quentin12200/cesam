interface CalvingIconProps {
  size?: number;
  className?: string;
}

export default function CalvingIcon({
  size = 24,
  className = "",
}: CalvingIconProps) {
  // Réserver la place nécessaire aux deux profils, y compris dans les raccourcis compacts.
  const width = Math.max(34, size);
  return (
    <svg
      width={width}
      height={Math.round(width * 0.8)}
      style={{ width, height: Math.round(width * 0.8), flexShrink: 0 }}
      viewBox="0 0 112 88"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <g strokeWidth={width < 40 ? 5 : 4.3}>
        <path d="M9 6C26 5 44 3 55 6C65 9 73 19 72 33C70 41 77 47 75 52M46 19Q33 9 23 14C17 18 30 33 44 27M56 31Q57 33 60 33M67 52l.5 1M35 37C36 51 49 48 56 56Q61 62 69 59M3 82C3 68 16 45 39 46"/>
        <path d="M80 84C79 77 81 70 73 65C66 61 67 52 75 52C81 52 81 48 87 49Q93 50 94 56Q102 53 108 60Q102 68 92 63M95 65C95 75 104 73 106 84"/>
      </g>
      <circle cx="82" cy="57" r="2.2" fill="currentColor" stroke="none"/>
    </svg>
  );
}

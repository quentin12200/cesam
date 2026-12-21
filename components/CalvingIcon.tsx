import { CowHeadShape } from "@/components/TroupeauIcons";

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
      viewBox="0 0 112 76"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <g transform="translate(2 5) scale(1.34) rotate(10 24 24)" strokeWidth="2.6">
        <CowHeadShape compact />
      </g>
      <g transform="translate(108 26) scale(-0.88 0.96) rotate(-17 24 24)" strokeWidth="3.1">
        <CowHeadShape compact />
      </g>
    </svg>
  );
}

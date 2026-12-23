import type { ReactNode, SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "width" | "height" | "children"> & { size?: number };

function ActionIcon({ size = 24, children, ...props }: IconProps & { children: ReactNode }) {
  const dimension = Math.max(size, 24);
  return (
    <svg {...props} aria-hidden="true" focusable="false" width={dimension} height={dimension}
      style={{ ...props.style, width: dimension, height: dimension, flexShrink: 0 }}
      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.65}
      strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

export function HeatIcon(props: IconProps) {
  return (
    <ActionIcon {...props}>
      <path d="M12 2c1 5-7 7-7 13a7 7 0 0 0 14 0c0-3-1.6-5.3-3.5-7-.2 2-1.1 3-2.1 3.8C14.3 7 13.5 4.5 12 2Z" />
      <path d="M10 21c-1.8-2.2-1.3-4.9 1.8-7 .2 2 3.7 3.1 2.5 6.9" />
    </ActionIcon>
  );
}

export function BreedingIcon(props: IconProps) {
  return (
    <ActionIcon {...props}>
      <circle cx="7.5" cy="12.5" r="4.7" />
      <path d="M7.5 17.2v5M5 20.3h5M8.8 7.9a5.2 5.2 0 1 1 3.6 7.5M17.9 5.9 22 2m-4.5 0H22v4.5" />
    </ActionIcon>
  );
}

export function UltrasoundIcon(props: IconProps) {
  return (
    <ActionIcon {...props}>
      <rect x="2" y="3" width="20" height="15" rx="2" />
      <path d="M9 18v3m6-3v3M7 21h10M10 6.5a4 4 0 0 0 4 0l5 6a13 13 0 0 1-14 0l5-6Z" />
      <path d="M9 11.6a6.6 6.6 0 0 0 6 0" />
    </ActionIcon>
  );
}

export function WeighingIcon(props: IconProps) {
  return (
    <ActionIcon {...props}>
      <rect x="2" y="2" width="20" height="20" rx="3" />
      <path d="M5 12a7 7 0 0 1 14 0H5Zm7 0 2.5-4.3M8 8.5l.8.8M12 7v1" />
      <path strokeWidth={1.3} d="M7.7 15.1v4.4m3.3-4.4-3 2.3 3.1 2.1m5.4-3.9a2 2 0 0 0-3.4 1.7c0 2.1 1.8 2.8 3.4 1.7v-1.5h-1.4" />
    </ActionIcon>
  );
}

export function TrimmingIcon(props: IconProps) {
  return (
    <ActionIcon {...props}>
      <path d="M10.2 3C6.5 5 2.5 11 2.5 15.6c0 3 1.7 5.4 4.1 5.4 3.8 0 4.7-3.8 3.7-7.9-.7-2.9-.9-6.1-.1-10.1Zm3.6 0c3.7 2 7.7 8 7.7 12.6 0 3-1.7 5.4-4.1 5.4-3.8 0-4.7-3.8-3.7-7.9.7-2.9.9-6.1.1-10.1Z" />
    </ActionIcon>
  );
}

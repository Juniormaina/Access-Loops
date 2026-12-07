import type { SVGProps } from "react";

interface LoopMarkProps extends Omit<SVGProps<SVGSVGElement>, "width" | "height"> {
  size?: number;
}

/**
 * AccessLoop brand mark: two interlocking loops, one lending and one returning.
 * Strokes use currentColor so it works on any tile colour.
 */
function LoopMark({ size = 24, ...props }: LoopMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="3" y="9" width="17" height="14" rx="7" />
      <rect x="12" y="9" width="17" height="14" rx="7" opacity="0.62" />
    </svg>
  );
}

export default LoopMark;

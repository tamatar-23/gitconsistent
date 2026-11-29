import Link from "next/link";
import React from "react";

export function GitGridMark({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="1" y="1" width="18" height="18" rx="1.5" stroke="currentColor" strokeWidth="1" />
      <line x1="1" y1="5.5" x2="19" y2="5.5" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.45" />
      <line x1="1" y1="10" x2="19" y2="10" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.45" />
      <line x1="1" y1="14.5" x2="19" y2="14.5" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.45" />
      <line x1="5.5" y1="1" x2="5.5" y2="19" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.45" />
      <line x1="10" y1="1" x2="10" y2="19" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.45" />
      <line x1="14.5" y1="1" x2="14.5" y2="19" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.45" />
      <rect x="10" y="1" width="4.5" height="4.5" fill="var(--accent)" />
      <rect x="5.5" y="5.5" width="4.5" height="4.5" fill="currentColor" />
      <rect x="14.5" y="10" width="4.5" height="4.5" fill="currentColor" />
      <rect x="1" y="14.5" width="4.5" height="4.5" fill="var(--pass)" />
    </svg>
  );
}

export function Wordmark({
  href = "/",
  withMark = true,
  className = "",
}: {
  href?: string;
  withMark?: boolean;
  className?: string;
}) {
  const inner = (
    <span
      className={`inline-flex items-center gap-2.5 font-display font-semibold tracking-[-0.035em] text-ink no-underline ${className}`}
    >
      {withMark && <GitGridMark className="h-[18px] w-[18px] shrink-0 text-ink" />}
      <span className="leading-none">
        <span className="accent-italic pr-[0.03em] font-normal">git</span>
        <span>Consistent</span>
      </span>
    </span>
  );

  if (!href) return inner;
  return (
    <Link href={href} className="inline-flex items-center no-underline">
      {inner}
    </Link>
  );
}

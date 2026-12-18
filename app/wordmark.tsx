import Link from "next/link";
import type { MouseEventHandler } from "react";

type WordmarkProps = {
  href: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  onNavigate?: () => void;
};

export function Wordmark({ href, onClick, onNavigate }: WordmarkProps) {
  const props = {
    href, className: "wordmark", "aria-label": "HOVER.STUDIO — Home", onClick,
  };
  const label = (
    <span className="wordmark-name">
      HOVER
      <span className="wordmark-underscore" aria-hidden="true" />
      <sup className="wordmark-trademark" aria-hidden="true">™</sup>
    </span>
  );
  // Local fragments use the same repeatable anchor handler as “Back to top”.
  return href.startsWith("#")
    ? <a {...props}>{label}</a>
    : <Link {...props} onNavigate={onNavigate}>{label}</Link>;
}

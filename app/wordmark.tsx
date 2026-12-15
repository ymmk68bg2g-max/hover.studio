import Link from "next/link";
import type { MouseEventHandler } from "react";

type WordmarkProps = {
  href: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  onNavigate?: () => void;
};

export function Wordmark({ href, onClick, onNavigate }: WordmarkProps) {
  return (
    <Link href={href} className="wordmark" aria-label="HOVER.STUDIO — Home" onClick={onClick} onNavigate={onNavigate}>
      <span className="wordmark-name">
        HOVER
        <span className="wordmark-underscore" aria-hidden="true" />
        <sup className="wordmark-trademark" aria-hidden="true">™</sup>
      </span>
    </Link>
  );
}

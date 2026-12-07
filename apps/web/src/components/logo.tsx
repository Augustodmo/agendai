import clsx from 'clsx';
import Link from 'next/link';

/** Wordmark: the "í" of "aí" gets the highlighter, like a booked slot. */
export function Logo({ inverted, className }: { inverted?: boolean; className?: string }) {
  return (
    <Link
      href="/"
      className={clsx(
        'font-display text-xl font-bold tracking-tight',
        inverted ? 'text-white' : 'text-ink',
        className,
      )}
    >
      agend<span className="marker px-0.5 text-ink">aí</span>
    </Link>
  );
}

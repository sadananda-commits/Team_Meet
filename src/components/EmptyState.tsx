import Link from 'next/link';

interface EmptyStateProps {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}

export function EmptyState({ title, description, actionHref, actionLabel }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line px-6 py-12 text-center">
      <h3 className="font-display text-base font-medium text-ink">{title}</h3>
      <p className="max-w-sm text-sm text-slate">{description}</p>
      {actionHref && actionLabel && (
        <Link href={actionHref} className="mt-1 rounded-full bg-indigo px-4 py-2 text-sm font-medium text-white hover:bg-indigo-dim">
          {actionLabel}
        </Link>
      )}
    </div>
  );
}

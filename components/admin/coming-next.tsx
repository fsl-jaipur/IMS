import { Clock } from 'lucide-react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { PageHeader } from './page-header';

interface ComingNextProps {
  title: string;
  summary: string;
  points: string[];
}

/** Placeholder for screens planned after the admin prototype. */
export const ComingNext = ({ title, summary, points }: ComingNextProps) => (
  <>
    <PageHeader title={title} subtitle="Coming next · not part of this prototype" />
    <Card className="max-w-2xl p-6">
      <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-md bg-surface-100 text-ink-muted">
        <Clock size={20} strokeWidth={1.8} />
      </span>
      <h2 className="mt-4 text-title text-ink">This screen is coming next</h2>
      <p className="mt-1 text-body text-ink-muted">{summary}</p>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-body text-ink">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <Link href="/" className="mt-6 inline-block text-label text-fabric-700 underline underline-offset-2">
        Back to the dashboard
      </Link>
    </Card>
  </>
);

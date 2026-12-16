import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-md rounded-lg border border-border bg-surface-0 p-6 shadow-card">
        <p className="text-caption text-ink-muted">404</p>
        <h1 className="mt-1 text-title text-ink">Page not found</h1>
        <p className="mt-1 text-body text-ink-muted">This page does not exist in the prototype.</p>
        <Link
          href="/"
          className="mt-5 inline-flex h-9 items-center rounded-md bg-brand px-4 text-label text-white hover:bg-brand-hover"
        >
          Go to the dashboard
        </Link>
      </div>
    </main>
  );
}

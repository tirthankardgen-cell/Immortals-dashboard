import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="empty">
      <h1>Page unavailable</h1>
      <Link className="button primary" href="/">
        Return home
      </Link>
    </main>
  );
}

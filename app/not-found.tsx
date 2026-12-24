import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#faf9f6] text-zinc-900 p-6 text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-stone-500 mb-2">404</p>
      <h1 className="font-serif text-3xl font-semibold text-zinc-900 mb-2">Page not found</h1>
      <p className="text-sm text-stone-600 mb-6 max-w-sm">
        The page you requested doesn&apos;t exist or may have moved.
      </p>
      <Link
        href="/"
        className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-sm font-semibold hover:bg-zinc-800 transition-colors"
      >
        Back to ISEE Upper Study Master
      </Link>
    </div>
  );
}

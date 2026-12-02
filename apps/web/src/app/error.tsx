"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-5 py-10 text-slate-200">
      <section className="w-full max-w-lg rounded-xl border border-slate-800 bg-[#101720] p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-rose-400">
          Request failed
        </p>
        <h1 className="mt-3 text-xl font-semibold text-white">
          Unable to load this view
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Traceforge could not retrieve the required data. Check ClickHouse and
          application logs, then try again.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-500"
        >
          Try again
        </button>
      </section>
    </main>
  );
}

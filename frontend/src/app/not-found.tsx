import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <section className="max-w-lg text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-indigo-600">404</p>
        <h1 className="mt-3 text-3xl font-extrabold text-slate-950">Page not found</h1>
        <p className="mt-3 text-slate-600">The page may have moved or the address may be incorrect.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">Go home</Link>
          <Link href="/courses" className="rounded-lg border border-slate-200 px-4 py-2 font-semibold text-indigo-700">Explore courses</Link>
        </div>
      </section>
    </main>
  );
}

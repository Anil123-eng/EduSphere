"use client";

import { useEffect, useState } from "react";

type Course = { id: string; title: string; description?: string; status: string };

export default function Home() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
    fetch(`${base}/api/courses`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Course catalog unavailable");
        return response.json();
      })
      .then((body) => setCourses(body.data || []))
      .catch((reason: unknown) => {
        setCourses([]);
        setError(reason instanceof Error ? reason.message : "Course catalog unavailable");
      })
      .finally(() => setLoading(false));
  }, []);
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div><p className="text-sm font-semibold uppercase tracking-wide text-blue-700">EduSphere</p><h1 className="mt-1 text-3xl font-bold text-slate-950">Learning dashboard</h1></div>
        <nav aria-label="LMS areas" className="flex gap-2 text-sm"><a className="rounded-md bg-slate-900 px-3 py-2 text-white" href="#catalog">Catalog</a><a className="rounded-md px-3 py-2 text-slate-700 hover:bg-slate-100" href="#progress">My progress</a><a className="rounded-md px-3 py-2 text-slate-700 hover:bg-slate-100" href="#author">Course author</a></nav>
      </header>
      <section id="catalog" className="py-8" aria-labelledby="catalog-title">
        <h2 id="catalog-title" className="text-xl font-semibold text-slate-900">Course catalog</h2>
        {loading ? <p className="mt-4 rounded-lg border border-slate-200 p-6 text-slate-600" role="status" aria-live="polite">Loading courses...</p> : error ? <p className="mt-4 rounded-lg border border-red-300 bg-red-50 p-6 text-red-800" role="alert">{error}</p> : courses.length === 0 ? <p className="mt-4 rounded-lg border border-slate-200 p-6 text-slate-600">No courses are available. Start the API and migrate the database to add courses.</p> :
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{courses.map((course) => <article key={course.id} className="rounded-xl border border-slate-200 p-5 shadow-sm"><span className="text-xs font-semibold text-blue-700">{course.status}</span><h3 className="mt-2 font-semibold">{course.title}</h3><p className="mt-2 text-sm text-slate-600">{course.description || "No description"}</p><button className="mt-4 rounded-md bg-blue-700 px-3 py-2 text-sm font-medium text-white" type="button">Open course</button></article>)}</div>}
      </section>
      <section className="grid gap-4 py-4 md:grid-cols-3" aria-label="Learner overview">
        <article id="progress" className="rounded-xl bg-slate-900 p-5 text-white"><h2 className="font-semibold">My progress</h2><p className="mt-2 text-sm text-slate-300">View lessons, attempts, grades, and certificates.</p></article>
        <article id="author" className="rounded-xl border border-slate-200 p-5"><h2 className="font-semibold">Course author</h2><p className="mt-2 text-sm text-slate-600">Build topics, lessons, assessments, and assignments.</p></article>
        <article className="rounded-xl border border-slate-200 p-5"><h2 className="font-semibold">Admin reporting</h2><p className="mt-2 text-sm text-slate-600">Monitor enrollment and learning outcomes.</p></article>
      </section>
    </main>
  );
}

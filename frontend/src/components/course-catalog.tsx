"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/api";

type Course = { id: string; title: string; description: string | null; status: string };
type CourseList = { data: Course[] };

export function CourseCatalog() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(search = "") {
    setLoading(true);
    setError("");
    try {
      const result = await api<CourseList>(`/api/courses?limit=50&search=${encodeURIComponent(search)}`);
      setCourses(result.data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Course catalog unavailable.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void Promise.resolve().then(() => load()); }, []);

  function search(event: FormEvent) {
    event.preventDefault();
    void load(query);
  }

  return (
    <section>
      <form onSubmit={search} className="mb-7 flex gap-2">
        <label className="sr-only" htmlFor="course-search">Search courses</label>
        <input id="course-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search courses..." className="form-input mt-0" />
        <button className="shrink-0 rounded-lg bg-indigo-600 px-5 font-semibold text-white hover:bg-indigo-700">Search</button>
      </form>
      {loading ? <p role="status" className="rounded-xl bg-white p-8 text-slate-600">Loading courses...</p> :
        error ? <p role="alert" className="rounded-xl bg-rose-50 p-5 text-rose-700">{error}</p> :
          courses.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600">No courses found. Try another search.</p> :
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((course) => <article key={course.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <span className="w-fit rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">{course.status}</span>
                <h2 className="mt-4 text-xl font-bold">{course.title}</h2>
                <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{course.description || "Learn at your own pace with this course."}</p>
                <Link href={`/courses/${course.id}`} className="mt-5 text-sm font-bold text-indigo-600 hover:underline">View course →</Link>
              </article>)}
            </div>}
    </section>
  );
}

"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { QuizRunner } from "@/components/quiz-runner";
import { api } from "@/lib/api";

type Course = { id: string; title: string; description: string | null; status: string };
type Topic = { id: string; title: string; order: number };
type Lesson = { id: string; title: string; order: number };
type LessonContent = { id: string; title: string; content: string | null; video_url?: string | null };
type Assessment = { id: string; title: string; max_attempts: number; passing_score: number };
type List<T> = { data: T[] };

export default function CourseDetails() {
  const params = useParams<{ id: string }>();
  const courseId = params.id;
  const [course, setCourse] = useState<Course | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [lessons, setLessons] = useState<Record<string, Lesson[]>>({});
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [enrolled, setEnrolled] = useState(false);
  const [completed, setCompleted] = useState<string[]>([]);
  const [openedLessons, setOpenedLessons] = useState<Record<string, LessonContent>>({});
  const [openingLesson, setOpeningLesson] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [courseResult, topicResult, assessmentResult] = await Promise.all([
          api<Course>(`/api/courses/${courseId}`),
          api<List<Topic>>(`/api/courses/${courseId}/topics`),
          api<List<Assessment>>(`/api/courses/${courseId}/assessments`),
        ]);
        setCourse(courseResult);
        setTopics(topicResult.data);
        setAssessments(assessmentResult.data);
        const lessonEntries = await Promise.all(topicResult.data.map(async (topic) => [topic.id, (await api<List<Lesson>>(`/api/topics/${topic.id}/lessons`)).data] as const));
        setLessons(Object.fromEntries(lessonEntries));
        if (localStorage.getItem("accessToken")) {
          const enrollments = await api<List<{ course_id: string }>>("/api/enrollments/me");
          setEnrolled(enrollments.data.some((item) => item.course_id === courseId));
          if (enrollments.data.some((item) => item.course_id === courseId)) {
            const progress = await api<List<{ lesson_id: string; completed: boolean }>>(`/api/progress/course/${courseId}`);
            setCompleted(progress.data.filter((item) => item.completed).map((item) => item.lesson_id));
          }
        }
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Unable to load course.");
      } finally {
        setLoading(false);
      }
    }
    void Promise.resolve().then(() => {
      setLoggedIn(Boolean(localStorage.getItem("accessToken")));
      return load();
    });
  }, [courseId]);

  async function enroll() {
    setError("");
    try {
      await api(`/api/courses/${courseId}/enroll`, { method: "POST" });
      setEnrolled(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to enroll.");
    }
  }

  async function openLesson(lessonId: string) {
    setError("");
    setOpeningLesson(lessonId);
    try {
      const lesson = await api<LessonContent>(`/api/lessons/${lessonId}`);
      setOpenedLessons((current) => ({ ...current, [lessonId]: lesson }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to open lesson.");
    } finally {
      setOpeningLesson("");
    }
  }

  async function markComplete(lessonId: string) {
    setError("");
    try {
      await api(`/api/lessons/${lessonId}/progress`, { method: "POST", body: JSON.stringify({ completed: true }) });
      setCompleted((current) => current.includes(lessonId) ? current : [...current, lessonId]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save progress.");
    }
  }

  return <><SiteHeader /><main className="mx-auto min-h-screen max-w-5xl px-5 py-10">
    <Link href="/courses" className="text-sm font-semibold text-indigo-600 hover:underline">← All courses</Link>
    {loading ? <p role="status" className="mt-8">Loading course...</p> : error && !course ? <p role="alert" className="mt-8 rounded-xl bg-rose-50 p-5 text-rose-700">{error}</p> : course && <>
      <section className="mt-5 rounded-2xl bg-gradient-to-br from-indigo-700 to-violet-600 p-8 text-white sm:p-12">
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold">{course.status}</span>
        <h1 className="mt-5 text-3xl font-extrabold sm:text-4xl">{course.title}</h1>
        <p className="mt-4 max-w-2xl text-indigo-100">{course.description || "Explore lessons and learn at your own pace."}</p>
        {!enrolled && loggedIn && <button onClick={enroll} className="mt-6 rounded-lg bg-white px-5 py-3 font-bold text-indigo-700 hover:bg-indigo-50">Enroll in this course</button>}
        {enrolled && <p className="mt-6 font-semibold">You are enrolled. Your progress is saved as you learn.</p>}
        {!loggedIn && <p className="mt-4 text-sm">Please <Link className="font-bold underline" href="/login">log in</Link> to enroll.</p>}
      </section>
      {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <section className="mt-9">
        <h2 className="text-2xl font-bold">Course content</h2>
        {topics.length === 0 && <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-slate-600">Lessons will be added soon.</p>}
        <div className="mt-4 space-y-4">{topics.map((topic) => <article key={topic.id} className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold">{topic.title}</h3>
          <ul className="mt-3 divide-y divide-slate-100">{(lessons[topic.id] || []).map((lesson) => <li key={lesson.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0 flex-1"><p className="font-medium">{lesson.title}</p>{openedLessons[lesson.id] && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{openedLessons[lesson.id].content || "No lesson content has been added yet."}</p>}</div>
            {enrolled && <div className="flex gap-2"><button onClick={() => void openLesson(lesson.id)} disabled={openingLesson === lesson.id} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-indigo-700 disabled:opacity-60">{openingLesson === lesson.id ? "Loading..." : openedLessons[lesson.id] ? "Reload lesson" : "Open lesson"}</button>{openedLessons[lesson.id] && <button onClick={() => void markComplete(lesson.id)} disabled={completed.includes(lesson.id)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-indigo-700 disabled:text-emerald-700">{completed.includes(lesson.id) ? "Completed ✓" : "Mark complete"}</button>}</div>}
            {!enrolled && <span className="text-sm text-slate-500">Enroll to unlock</span>}
          </li>)}</ul>
        </article>)}</div>
      </section>
      {assessments.length > 0 && <section className="mt-10"><h2 className="text-2xl font-bold">Quizzes</h2><div className="mt-4 space-y-4">{assessments.map((assessment) => <article key={assessment.id} className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-bold">{assessment.title}</h3><p className="mt-1 text-sm text-slate-500">Up to {assessment.max_attempts} attempts · Passing score {assessment.passing_score}%</p>{enrolled ? <QuizRunner assessmentId={assessment.id} /> : <p className="mt-3 text-sm text-slate-500">Enroll to take this quiz.</p>}</article>)}</div></section>}
    </>}
  </main></>;
}

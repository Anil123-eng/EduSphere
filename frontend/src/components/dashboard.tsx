"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError, api, clearSession, readSession, updateStoredUser, type User } from "@/lib/api";
import { SiteHeader } from "@/components/site-header";

type Course = { id: string; title: string; description: string | null; status: string };
type Enrollment = { course_id: string; title: string; status: string };
type Attempt = { id: string; assessment_title: string; course_title: string; score: number | null; max_score: number | null; percentage: number | null; status: string };
type Topic = { id: string; title: string };
type Assessment = { id: string; title: string; max_attempts: number; passing_score: number };
type EnrollmentRecord = { id: string; name: string; email: string; status: string };
type UserRecord = User & { created_at: string };
type List<T> = { data: T[] };

function Notice({ error }: { error: string }) {
  return error ? <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null;
}

function LearnerDashboard({ user, onProfileUpdated }: { user: User; onProfileUpdated: (user: User) => void }) {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [name, setName] = useState(user.name);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const [enrollmentResult, attemptResult] = await Promise.all([
          api<List<Enrollment>>("/api/enrollments/me"),
          api<List<Attempt>>("/api/attempts/me"),
        ]);
        setEnrollments(enrollmentResult.data);
        setAttempts(attemptResult.data);
        const percentages = await Promise.all(enrollmentResult.data.map(async (enrollment) => {
          const result = await api<List<{ completed: boolean }>>(`/api/progress/course/${enrollment.course_id}`);
          const done = result.data.filter((item) => item.completed).length;
          return [enrollment.course_id, result.data.length ? Math.round(done / result.data.length * 100) : 0] as const;
        }));
        setProgress(Object.fromEntries(percentages));
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Unable to load your dashboard.");
      } finally {
        setLoading(false);
      }
    }
    void Promise.resolve().then(() => load());
  }, []);

  async function updateProfile(event: FormEvent) {
    event.preventDefault();
    const profileName = name.trim();
    if (!profileName) {
      setError("Enter your name.");
      return;
    }
    setError("");
    setProfileSuccess("");
    setSavingProfile(true);
    try {
      const updated = await api<User>("/api/users/me", { method: "PATCH", body: JSON.stringify({ name: profileName }) });
      updateStoredUser(updated);
      onProfileUpdated(updated);
      setName(updated.name);
      setProfileSuccess("Profile updated successfully.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  return <div className="space-y-8">
    <Notice error={error} />
    <section><h2 className="text-xl font-bold">My courses</h2>{loading ? <p role="status" className="mt-4 text-slate-500">Loading your courses...</p> : enrollments.length === 0 ? <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-slate-600">You haven’t enrolled in a course yet. <Link className="font-semibold text-indigo-600" href="/courses">Explore courses</Link></p> : <div className="mt-4 grid gap-4 md:grid-cols-2">{enrollments.map((item) => <article key={item.course_id} className="rounded-xl border border-slate-200 bg-white p-5"><Link href={`/courses/${item.course_id}`} className="font-bold hover:text-indigo-600">{item.title}</Link><div className="mt-4 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-indigo-600" style={{ width: `${progress[item.course_id] || 0}%` }} /></div><p className="mt-2 text-sm text-slate-500">{progress[item.course_id] || 0}% complete</p></article>)}</div>}</section>
    <section><h2 className="text-xl font-bold">Quiz results</h2>{attempts.length === 0 ? <p className="mt-3 text-sm text-slate-500">Your completed quizzes will appear here.</p> : <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Quiz</th><th className="p-3">Course</th><th className="p-3">Result</th><th className="p-3">Status</th></tr></thead><tbody>{attempts.map((attempt) => <tr key={attempt.id} className="border-t border-slate-100"><td className="p-3 font-medium">{attempt.assessment_title}</td><td className="p-3">{attempt.course_title}</td><td className="p-3">{attempt.percentage == null ? "—" : `${Math.round(attempt.percentage)}%`}</td><td className="p-3">{attempt.status}</td></tr>)}</tbody></table></div>}</section>
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="font-bold">Profile</h2>
      <form onSubmit={updateProfile} className="mt-3 flex max-w-lg flex-col gap-3 sm:flex-row">
        <label className="flex-1 text-sm text-slate-600">Name<input value={name} onChange={(event) => { setName(event.target.value); setProfileSuccess(""); }} required maxLength={100} className="form-input" /></label>
        <button type="submit" disabled={savingProfile} className="self-end rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white disabled:cursor-wait disabled:opacity-70">{savingProfile ? "Saving profile..." : "Save profile"}</button>
      </form>
      {profileSuccess && <p role="status" className="mt-3 text-sm text-emerald-700">{profileSuccess}</p>}
      <p className="mt-3 text-sm text-slate-500">{user.email} · Learner</p>
    </section>
  </div>;
}

function InstructorCourse({ course, refresh }: { course: Course; refresh: () => void }) {
  const [title, setTitle] = useState(course.title);
  const [description, setDescription] = useState(course.description || "");
  const [status, setStatus] = useState(course.status);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[] | null>(null);
  const [topicTitle, setTopicTitle] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("");
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [assessmentTitle, setAssessmentTitle] = useState("");
  const [assessmentSetup, setAssessmentSetup] = useState<{ id: string; versionId: string } | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [optionA, setOptionA] = useState("");
  const [optionB, setOptionB] = useState("");
  const [correctOption, setCorrectOption] = useState<"A" | "B">("A");
  const [error, setError] = useState("");

  const loadTopics = useCallback(async () => {
    try {
      const [topicResult, assessmentResult] = await Promise.all([
        api<List<Topic>>(`/api/courses/${course.id}/topics`),
        api<List<Assessment>>(`/api/courses/${course.id}/assessments`),
      ]);
      setTopics(topicResult.data);
      setAssessments(assessmentResult.data);
      if (topicResult.data[0]) setSelectedTopic((current) => current || topicResult.data[0].id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load topics.");
    }
  }, [course.id]);
  useEffect(() => { void Promise.resolve().then(loadTopics); }, [loadTopics]);

  async function saveCourse(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await api(`/api/courses/${course.id}`, { method: "PATCH", body: JSON.stringify({ title, description, status }) });
      refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save course.");
    }
  }

  async function addTopic(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await api(`/api/courses/${course.id}/topics`, { method: "POST", body: JSON.stringify({ title: topicTitle }) });
      setTopicTitle("");
      await loadTopics();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to add topic.");
    }
  }

  async function addLesson(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await api(`/api/topics/${selectedTopic}/lessons`, { method: "POST", body: JSON.stringify({ title: lessonTitle }) });
      setLessonTitle("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to add lesson.");
    }
  }

  async function showEnrollments() {
    setError("");
    try {
      const result = await api<List<EnrollmentRecord>>(`/api/courses/${course.id}/enrollments`);
      setEnrollments(result.data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load enrollments.");
    }
  }

  async function createAssessment(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const created = await api<{ id: string; versionId: string }>(`/api/courses/${course.id}/assessments`, {
        method: "POST",
        body: JSON.stringify({ title: assessmentTitle, maxAttempts: 3, passingScore: 60 }),
      });
      setAssessmentSetup(created);
      setAssessmentTitle("");
      await loadTopics();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to create quiz.");
    }
  }

  async function addQuestion(event: FormEvent) {
    event.preventDefault();
    if (!assessmentSetup) return;
    setError("");
    try {
      await api(`/api/assessments/${assessmentSetup.id}/questions`, {
        method: "POST",
        body: JSON.stringify({
          versionId: assessmentSetup.versionId,
          text: questionText,
          marks: 1,
          options: [
            { text: optionA, isCorrect: correctOption === "A" },
            { text: optionB, isCorrect: correctOption === "B" },
          ],
        }),
      });
      setQuestionText("");
      setOptionA("");
      setOptionB("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to add question.");
    }
  }

  async function deleteCourse() {
    if (!window.confirm(`Delete "${course.title}"? This also removes its lessons and enrollments.`)) return;
    try {
      await api(`/api/courses/${course.id}`, { method: "DELETE" });
      refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to delete course.");
    }
  }

  return <article className="rounded-2xl border border-slate-200 bg-white p-5">
    <Notice error={error} />
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{course.title}</h3><span className="text-xs font-semibold text-indigo-600">{status}</span></div><div className="flex gap-2"><button onClick={showEnrollments} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">View enrollments{enrollments !== null ? ` (${enrollments.length})` : ""}</button><button onClick={deleteCourse} className="rounded-lg border border-rose-200 px-3 py-2 text-sm text-rose-700">Delete</button></div></div>
    {enrollments && <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-2">Learner</th><th className="p-2">Email</th><th className="p-2">Status</th></tr></thead><tbody>{enrollments.map((entry) => <tr key={entry.id} className="border-t"><td className="p-2">{entry.name}</td><td className="p-2">{entry.email}</td><td className="p-2">{entry.status}</td></tr>)}</tbody></table></div>}
    <form onSubmit={saveCourse} className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm text-slate-600">Course title<input className="form-input" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} /></label><label className="text-sm text-slate-600">Description<input className="form-input" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} /></label><label className="text-sm text-slate-600">Publication status<select className="form-input" value={status} onChange={(event) => setStatus(event.target.value)}><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option></select></label><button className="w-fit self-end rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Save changes</button></form>
    <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
      <form onSubmit={addTopic} className="flex items-end gap-2"><label className="flex-1 text-sm text-slate-600">Add a topic<input className="form-input" value={topicTitle} onChange={(event) => setTopicTitle(event.target.value)} required /></label><button className="rounded-lg border border-indigo-200 px-3 py-3 text-sm font-semibold text-indigo-700">Add topic</button></form>
      {topics.length > 0 && <form onSubmit={addLesson} className="flex items-end gap-2"><label className="flex-1 text-sm text-slate-600">Add lesson<select className="form-input" value={selectedTopic} onChange={(event) => setSelectedTopic(event.target.value)}>{topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}</select><input className="form-input" placeholder="Lesson title" value={lessonTitle} onChange={(event) => setLessonTitle(event.target.value)} required /></label><button className="rounded-lg border border-indigo-200 px-3 py-3 text-sm font-semibold text-indigo-700">Add lesson</button></form>}
    </div>
    <section className="mt-5 border-t border-slate-100 pt-4">
      <h4 className="font-semibold">Quizzes</h4>
      {assessments.length > 0 && <ul className="mt-2 space-y-1 text-sm text-slate-600">{assessments.map((assessment) => <li key={assessment.id}>{assessment.title} · {assessment.max_attempts} attempts · passing {assessment.passing_score}%</li>)}</ul>}
      <form onSubmit={createAssessment} className="mt-3 flex flex-wrap items-end gap-2"><label className="min-w-52 flex-1 text-sm text-slate-600">Create a quiz<input className="form-input" value={assessmentTitle} onChange={(event) => setAssessmentTitle(event.target.value)} required maxLength={200} /></label><button className="rounded-lg border border-indigo-200 px-3 py-3 text-sm font-semibold text-indigo-700">Create quiz</button></form>
      {assessmentSetup && <form onSubmit={addQuestion} className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"><p className="sm:col-span-2 text-sm font-semibold">Add questions to this quiz</p><label className="sm:col-span-2 text-sm text-slate-600">Question<input className="form-input" value={questionText} onChange={(event) => setQuestionText(event.target.value)} required maxLength={2000} /></label><label className="text-sm text-slate-600">Option A<input className="form-input" value={optionA} onChange={(event) => setOptionA(event.target.value)} required maxLength={500} /></label><label className="text-sm text-slate-600">Option B<input className="form-input" value={optionB} onChange={(event) => setOptionB(event.target.value)} required maxLength={500} /></label><label className="text-sm text-slate-600">Correct answer<select className="form-input" value={correctOption} onChange={(event) => setCorrectOption(event.target.value as "A" | "B")}><option value="A">Option A</option><option value="B">Option B</option></select></label><button className="self-end rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">Add question</button></form>}
    </section>
  </article>;
}

function InstructorDashboard({ user }: { user: User }) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const result = await api<List<Course>>("/api/instructor/courses");
      setCourses(result.data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load courses.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void Promise.resolve().then(() => load()); }, []);

  async function createCourse(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await api("/api/courses", { method: "POST", body: JSON.stringify({ title, description }) });
      setTitle("");
      setDescription("");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to create course.");
    }
  }

  return <div className="space-y-6"><p className="text-sm text-slate-600">Welcome, {user.name}. Create a course, add topics and lessons, and manage learners.</p><Notice error={error} />
    <form onSubmit={createCourse} className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5"><h2 className="text-lg font-bold">Create a course</h2><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Title<input className="form-input" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} /></label><label className="text-sm font-medium">Description<input className="form-input" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} /></label></div><button className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">Create course</button></form>
    <section><h2 className="text-xl font-bold">Your courses</h2>{loading ? <p role="status" className="mt-3">Loading courses...</p> : courses.length === 0 ? <p className="mt-3 text-slate-500">You haven’t created any courses yet.</p> : <div className="mt-4 space-y-4">{courses.map((course) => <InstructorCourse key={course.id} course={course} refresh={() => void load()} />)}</div>}</section>
  </div>;
}

function AdminDashboard() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      const [userResult, courseResult, statsResult] = await Promise.all([
        api<List<UserRecord>>("/api/admin/users?limit=100"),
        api<List<Course>>("/api/instructor/courses?limit=100"),
        api<Record<string, number>>("/api/admin/stats"),
      ]);
      setUsers(userResult.data);
      setCourses(courseResult.data);
      setStats(statsResult);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load admin dashboard.");
    }
  }
  useEffect(() => { void Promise.resolve().then(() => load()); }, []);

  async function changeRole(userId: string, role: User["role"]) {
    try {
      await api(`/api/admin/users/${userId}`, { method: "PATCH", body: JSON.stringify({ role }) });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update role.");
    }
  }

  async function deleteUser(userId: string) {
    if (!window.confirm("Delete this user and their learning records?")) return;
    try {
      await api(`/api/admin/users/${userId}`, { method: "DELETE" });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to delete user.");
    }
  }

  async function deleteCourse(courseId: string) {
    if (!window.confirm("Delete this course and its content?")) return;
    try {
      await api(`/api/courses/${courseId}`, { method: "DELETE" });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to delete course.");
    }
  }

  return <div className="space-y-8"><Notice error={error} />
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["Users", stats.users], ["Courses", stats.courses], ["Enrollments", stats.enrollments], ["Quiz attempts", stats.attempts]].map(([label, count]) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-extrabold text-indigo-700">{count ?? "—"}</p></article>)}</section>
    <section><h2 className="text-xl font-bold">User management</h2><div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Action</th></tr></thead><tbody>{users.map((user) => <tr key={user.id} className="border-t border-slate-100"><td className="p-3 font-medium">{user.name}</td><td className="p-3">{user.email}</td><td className="p-3"><select aria-label={`Role for ${user.name}`} value={user.role} onChange={(event) => void changeRole(user.id, event.target.value as User["role"])} className="rounded-lg border border-slate-200 px-2 py-1">{["LEARNER", "INSTRUCTOR", "ADMIN"].map((role) => <option key={role} value={role}>{role}</option>)}</select></td><td className="p-3"><button onClick={() => void deleteUser(user.id)} className="text-rose-700 hover:underline">Delete</button></td></tr>)}</tbody></table></div></section>
    <section><h2 className="text-xl font-bold">Course management</h2><div className="mt-3 space-y-2">{courses.map((course) => <article key={course.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"><div><Link href={`/courses/${course.id}`} className="font-semibold hover:text-indigo-600">{course.title}</Link><p className="text-xs text-slate-500">{course.status}</p></div><button onClick={() => void deleteCourse(course.id)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm text-rose-700">Delete course</button></article>)}</div></section>
  </div>;
}

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void Promise.resolve().then(() => {
      const stored = readSession();
      if (!stored || !localStorage.getItem("accessToken")) {
        router.replace("/login");
        return;
      }
      return api<User>("/api/users/me")
        .then(setUser)
        .catch((reason) => {
          if (reason instanceof ApiError && reason.status === 401) {
            clearSession();
            router.replace("/login");
          } else {
            setError(reason instanceof Error ? reason.message : "Unable to load your dashboard.");
            setLoading(false);
          }
        })
        .then(() => setLoading(false));
    });
  }, [router]);

  return <><SiteHeader /><main className="mx-auto min-h-screen max-w-6xl px-5 py-10"><p className="text-sm font-bold uppercase tracking-wider text-indigo-600">Your workspace</p><h1 className="mt-2 text-3xl font-extrabold">Dashboard</h1>
    {loading ? <p role="status" className="mt-8">Loading dashboard...</p> : !user ? <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6"><Notice error={error} /><p className="mt-2 text-slate-600">Log in to view your role-specific dashboard.</p><Link href="/login" className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">Log in</Link></div> : <><nav className="my-6 flex flex-wrap gap-2 border-b border-slate-200 pb-4" aria-label="Dashboard sections"><span className="rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700">{user.role === "ADMIN" ? "Admin tools" : user.role === "INSTRUCTOR" ? "Instructor tools" : "Learner home"}</span><Link href="/courses" className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">Explore courses</Link></nav>{user.role === "ADMIN" ? <AdminDashboard /> : user.role === "INSTRUCTOR" || user.role === "COURSE_AUTHOR" ? <InstructorDashboard user={user} /> : <LearnerDashboard user={user} onProfileUpdated={setUser} />}</>}
  </main></>;
}

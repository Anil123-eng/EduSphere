"use client";

import { useRef, useState } from "react";
import { api } from "@/lib/api";

type Option = { id: string; text: string };
type Question = { id: string; text: string; marks: number; options: Option[] };
type QuestionsResponse = { data: Question[] };
type Attempt = { id: string };
type Result = { score: number; max_score: number; percentage: number };

export function QuizRunner({ assessmentId }: { assessmentId: string }) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const idempotencyKey = useRef<string | null>(null);

  async function start() {
    setBusy(true);
    setError("");
    try {
      const response = await api<QuestionsResponse>(`/api/assessments/${assessmentId}/questions`);
      setQuestions(response.data);
      idempotencyKey.current ||= crypto.randomUUID();
      setAttempt(await api<Attempt>(`/api/assessments/${assessmentId}/attempts`, {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey.current },
      }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not start quiz.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!attempt) return;
    setBusy(true);
    setError("");
    try {
      const response = await api<Result>(`/api/attempts/${attempt.id}/submit`, { method: "POST", body: JSON.stringify({ answers }) });
      setResult(response);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not submit quiz.");
    } finally {
      setBusy(false);
    }
  }

  if (result) return <p className="mt-3 rounded-lg bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">Quiz result: {result.score}/{result.max_score} ({Math.round(result.percentage)}%)</p>;
  if (!attempt) return <div className="mt-3">{error && <p role="alert" className="mb-2 text-sm text-rose-700">{error}</p>}<button disabled={busy} onClick={start} className="rounded-lg border border-indigo-200 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60">{busy ? "Starting..." : "Start quiz"}</button></div>;

  return <div className="mt-4 space-y-4">
    {questions.map((question, index) => <fieldset key={question.id} className="rounded-xl border border-slate-200 p-4">
      <legend className="px-1 font-semibold">{index + 1}. {question.text}</legend>
      {question.options.map((option) => <label key={option.id} className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={(answers[question.id] || []).includes(option.id)} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.checked ? [...(current[question.id] || []), option.id] : (current[question.id] || []).filter((id) => id !== option.id) }))} />
        {option.text}
      </label>)}
    </fieldset>)}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    <button disabled={busy} onClick={submit} className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{busy ? "Submitting..." : "Submit answers"}</button>
  </div>;
}

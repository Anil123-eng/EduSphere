import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export default function BecomeInstructorPage() {
  return <><SiteHeader /><main className="mx-auto min-h-[calc(100vh-64px)] max-w-4xl px-5 py-16"><div className="rounded-3xl bg-gradient-to-br from-indigo-700 to-violet-600 p-8 text-white sm:p-12"><p className="text-sm font-bold uppercase tracking-widest text-indigo-100">Teach with EduSphere</p><h1 className="mt-3 max-w-2xl text-4xl font-extrabold">Share what you know. Help someone grow.</h1><p className="mt-5 max-w-2xl leading-7 text-indigo-100">Create structured courses, add lessons and quizzes, and follow learner progress. Instructor accounts are assigned by an administrator to keep course publishing safe.</p><Link href="/register" className="mt-7 inline-block rounded-lg bg-white px-5 py-3 font-bold text-indigo-700">Create an account</Link></div><p className="mt-6 text-sm text-slate-500">Already have an account? Ask your platform administrator to assign the Instructor role.</p></main></>;
}

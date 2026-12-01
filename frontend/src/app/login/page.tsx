import { SiteHeader } from "@/components/site-header";
import { AuthForm } from "@/components/auth-form";

export default function LoginPage() {
  return <><SiteHeader /><main className="mx-auto grid min-h-[calc(100vh-64px)] w-full max-w-6xl place-items-center px-5 py-12"><section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"><p className="text-sm font-bold uppercase tracking-wider text-indigo-600">Welcome back</p><h1 className="mb-6 mt-2 text-3xl font-bold text-slate-950">Log in to EduSphere</h1><AuthForm mode="login" /></section></main></>;
}

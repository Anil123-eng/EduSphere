import { SiteHeader } from "@/components/site-header";
import { CourseCatalog } from "@/components/course-catalog";

export default function CoursesPage() {
  return <><SiteHeader /><main className="mx-auto min-h-screen max-w-6xl px-5 py-12"><p className="text-sm font-bold uppercase tracking-wider text-indigo-600">Discover</p><h1 className="mt-2 text-4xl font-extrabold text-slate-950">Explore courses</h1><p className="mb-8 mt-3 max-w-2xl text-slate-600">Find a course, enroll, and learn at your own pace.</p><CourseCatalog /></main></>;
}

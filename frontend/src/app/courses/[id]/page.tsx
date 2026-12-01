import { Suspense } from "react";
import CourseDetails from "@/components/course-details";

export default function CoursePage() {
  return <Suspense fallback={<p role="status" className="p-8">Loading course...</p>}><CourseDetails /></Suspense>;
}

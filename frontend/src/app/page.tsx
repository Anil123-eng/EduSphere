import Link from "next/link";

type IconName =
  | "courses"
  | "progress"
  | "assessment"
  | "certificate"
  | "notification"
  | "analytics"
  | "learner"
  | "instructor"
  | "author"
  | "assessor"
  | "admin";

function Icon({ name, color }: { name: IconName; color: string }) {
  const common = { width: 27, height: 27, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (name === "courses") return <svg {...common}><path d="M12 6.5c-2.4-1.8-5.1-2.2-8-1.5v12c2.9-.7 5.6-.3 8 1.5 2.4-1.8 5.1-2.2 8-1.5v-12c-2.9-.7-5.6-.3-8 1.5Z"/><path d="M12 6.5v12"/></svg>;
  if (name === "progress") return <svg {...common}><circle cx="9" cy="7" r="3"/><circle cx="17" cy="8" r="2"/><path d="M3 19c.4-4 2.4-6 6-6s5.6 2 6 6M14 17c.6-2.2 2-3.4 4-3.4 2.2 0 3.5 1.5 4 4"/></svg>;
  if (name === "assessment") return <svg {...common}><rect x="5" y="4" width="14" height="17" rx="1"/><path d="M9 3h6v3H9zM8.5 13l2.2 2.2 4.8-5"/></svg>;
  if (name === "certificate") return <svg {...common}><rect x="3" y="4" width="18" height="13" rx="1"/><circle cx="9" cy="10" r="2"/><path d="M6.5 14.5c1.7-1.2 3.3-1.2 5 0M15 8h3M15 11h3M15 14h2M17 17l-2 4-2-2-2 1"/></svg>;
  if (name === "notification") return <svg {...common}><path d="M18 16H6l1.5-2V9a4.5 4.5 0 0 1 9 0v5L18 16Z"/><path d="M10 19h4M12 3v2"/></svg>;
  if (name === "analytics") return <svg {...common}><path d="M4 20V11M10 20V7M16 20v-6M22 20V4"/><path d="M2 20h21"/></svg>;
  if (name === "learner") return <svg {...common}><circle cx="12" cy="7" r="4"/><path d="M5 21c.5-5 3-7 7-7s6.5 2 7 7"/></svg>;
  if (name === "instructor") return <svg {...common}><rect x="3" y="5" width="14" height="10" rx="1"/><path d="M7 19h12M17 9l4-2v7"/></svg>;
  if (name === "author") return <svg {...common}><path d="M4 20l5-1 10-10-4-4L5 15l-1 5Z"/><path d="M13 7l4 4"/></svg>;
  if (name === "assessor") return <svg {...common}><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/><circle cx="18" cy="18" r="4" fill="#fff"/><path d="M16 18l1.5 1.5L20 16"/></svg>;
  return <svg {...common}><path d="M12 3 20 6v5c0 5-3.2 8.3-8 10-4.8-1.7-8-5-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>;
}
function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="EduSphere home">
      <svg width="28" height="32" viewBox="0 0 28 32" fill="none" aria-hidden="true">
        <path d="M14 2 26 7.5 14 13 2 7.5 14 2Z" fill="#5361F5"/>
        <path d="m2 12 10 5v10L2 21.7V12Z" fill="#5361F5"/>
        <path d="m26 12-10 5v10l10-5.3V12Z" fill="#5361F5"/>
        <path d="m14 13-9-4v4l9 4 9-4v-4l-9 4Z" fill="#7C5CF3"/>
      </svg>
      <span className="text-[25px] font-extrabold tracking-[-1.2px] text-[#0e1729]"><span>Edu</span><span className="text-[#4d48f5]">Sphere</span></span>
    </Link>
  );
}

const features: { icon: IconName; title: string; text: string; color: string; bg: string }[] = [
  { icon: "courses", title: "Structured Courses", text: "Create and organize courses with topics, lessons and learning paths.", color: "#5b54f5", bg: "#eef0ff" },
  { icon: "progress", title: "Track Progress", text: "Monitor learning progress and keep students motivated.", color: "#10ad72", bg: "#daf8ec" },
  { icon: "assessment", title: "Assess & Grade", text: "Create assessments, assignments and grade with ease.", color: "#ff9e16", bg: "#fff2d9" },
  { icon: "certificate", title: "Certificates", text: "Award certificates and recognize learner achievements.", color: "#f34d82", bg: "#ffe6ef" },
  { icon: "notification", title: "Notifications", text: "Stay updated with real-time alerts and important announcements.", color: "#4b74ef", bg: "#e8efff" },
  { icon: "analytics", title: "Learning Analytics", text: "Gain insights with powerful analytics and reports.", color: "#7757ef", bg: "#eeeaff" },
];

const audiences: { icon: IconName; title: string; text: string; color: string; bg: string }[] = [
  { icon: "learner", title: "Learners", text: "Access courses, learn at your own pace and achieve your goals.", color: "#6254f5", bg: "#eef0ff" },
  { icon: "instructor", title: "Instructors", text: "Create courses, manage content and engage learners.", color: "#12ae72", bg: "#daf8ec" },
  { icon: "author", title: "Course Authors", text: "Design high-quality learning materials and resources.", color: "#f69a16", bg: "#fff2d9" },
  { icon: "assessor", title: "Assessors", text: "Evaluate submissions and provide valuable feedback.", color: "#ef4f7d", bg: "#ffe6ef" },
  { icon: "admin", title: "Administrators", text: "Manage courses, users and platform settings efficiently.", color: "#4b73eb", bg: "#e8efff" },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-[#f8f9fc] text-[#111827]">
      <header className="h-[78px] border-b border-[#edf0f6] bg-white">
        <div className="mx-auto flex h-full max-w-[1150px] items-center justify-between px-6">
          <Logo />
          <nav className="hidden items-center gap-[29px] text-[13px] font-semibold text-[#1f2937] md:flex" aria-label="Main navigation">
            <Link className="text-[#5145f5]" href="/">Home</Link>
            <Link href="/courses">Courses</Link>
            <a href="#about">About</a>
            <a href="#how">How it Works</a>
          </nav>
          <div className="flex items-center gap-[16px] text-[13px] font-semibold">
            <Link className="text-[#0f172a]" href="/login">Log in</Link>
            <Link className="rounded-[5px] bg-[#5545ed] px-[18px] py-[10px] text-white shadow-[0_4px_10px_rgba(85,69,237,.16)]" href="/register">Get started</Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-[1150px] px-6 pt-[49px] text-center">
          <div className="inline-flex h-[20px] items-center rounded-full bg-[#ebedff] px-[12px] text-[10px] font-bold uppercase tracking-[.25px] text-[#5545ed]">Learning Management Platform</div>
          <h1 className="mt-[9px] text-[44px] leading-[1.02] font-extrabold tracking-[-1.5px] text-[#0d1526]">
            Learn. Teach.
            <br />
            <span className="text-[#563df0]">Grow Together.</span>
          </h1>
          <p className="mx-auto mt-[19px] max-w-[460px] text-[13px] leading-[21px] text-[#687386]">
            EduSphere is a complete platform to create, manage and deliver
            <br className="hidden sm:block" /> engaging learning experiences for everyone.
          </p>
          <div className="mt-[22px] flex justify-center gap-[13px]">
            <Link className="h-[33px] rounded-[5px] bg-[#5545ed] px-[21px] py-[8px] text-[12px] font-semibold text-white shadow-[0_5px_12px_rgba(85,69,237,.12)]" href="/courses">Explore Courses</Link>
            <Link className="h-[33px] rounded-[5px] border border-[#665af5] px-[21px] py-[8px] text-[12px] font-semibold text-[#5545ed]" href="/become-instructor">Become an Instructor</Link>
          </div>
        </section>

        <section id="courses" className="mx-auto max-w-[820px] px-6 pt-[25px]">
          <div className="grid grid-cols-1 gap-[13px] sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <article key={feature.title} className="flex h-[88px] items-start gap-[13px] rounded-[8px] border border-[#e8ebf1] bg-white px-[14px] py-[14px] text-left shadow-[0_1px_4px_rgba(15,23,42,.08)]">
                <div className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-[6px]" style={{ backgroundColor: feature.bg }}>
                  <Icon name={feature.icon} color={feature.color} />
                </div>
                <div className="pt-[2px]">
                  <h2 className="text-[12px] font-extrabold text-[#1d2433]">{feature.title}</h2>
                  <p className="mt-[7px] text-[10.5px] leading-[16.5px] text-[#667085]">{feature.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="how" className="mx-auto max-w-[970px] px-6 pt-[26px]">
          <h2 className="text-center text-[16px] font-extrabold text-[#111827]">Built for everyone</h2>
          <div className="mt-[12px] grid grid-cols-1 gap-[12px] rounded-[8px] border border-[#eaedf2] bg-white px-[22px] py-[18px] sm:grid-cols-2 lg:grid-cols-5">
            {audiences.map((audience) => (
              <article key={audience.title} className="flex items-start gap-[10px] text-left">
                <div className="flex h-[47px] w-[47px] shrink-0 items-center justify-center rounded-[5px]" style={{ backgroundColor: audience.bg }}>
                  <Icon name={audience.icon} color={audience.color} />
                </div>
                <div className="pt-[1px]">
                  <h3 className="text-[10.5px] font-extrabold text-[#1d2433]">{audience.title}</h3>
                  <p className="mt-[5px] text-[10.5px] leading-[15.5px] text-[#667085]">{audience.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="about" className="mt-[26px] border-t border-[#edf0f4] px-6 pt-[18px] text-center">
          <h2 className="text-[15px] font-extrabold text-[#111827]">About EduSphere</h2>
          <p className="mx-auto mt-[8px] max-w-[650px] text-[10.5px] leading-[18px] text-[#667085]">
            EduSphere is a learning management platform designed to empower educators and learners.
            <br />It helps you teach better, learn better and grow together.
          </p>
        </section>
      </main>

      <footer className="mt-[12px] h-[59px] border-t border-[#edf0f4] bg-white">
        <div className="mx-auto flex h-full max-w-[1150px] items-center justify-between px-[20px] text-[10.5px] text-[#667085]">
          <p>@ 2025 EduSphere. All rights reserved.</p>
          <nav className="flex gap-[42px]" aria-label="Footer navigation">
            <Link href="/#about">About Us</Link>
            <Link href="/#about">Privacy Policy</Link>
            <Link href="/#about">Terms of Service</Link>
            <a href="mailto:hello@edusphere.example">Contact</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

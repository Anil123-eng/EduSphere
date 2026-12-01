"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, clearSession, readSession, sessionChangedEvent, type User } from "@/lib/api";

export function SiteHeader() {
  const [user, setUser] = useState<User | null>(null);
  const router = useRouter();

  useEffect(() => {
    const updateUser = () => setUser(readSession());
    void Promise.resolve().then(updateUser);
    window.addEventListener(sessionChangedEvent, updateUser);
    return () => window.removeEventListener(sessionChangedEvent, updateUser);
  }, []);

  async function logout() {
    const refreshToken = localStorage.getItem("refreshToken");
    try {
      if (refreshToken) await api("/api/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken }) });
    } catch {
      // Clear the local session even when the API is unavailable.
    } finally {
      clearSession();
      setUser(null);
      router.push("/");
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" className="text-xl font-extrabold tracking-tight text-slate-950"><span className="text-indigo-600">Edu</span>Sphere</Link>
        <nav className="flex items-center gap-3 text-sm font-medium text-slate-700 sm:gap-6" aria-label="Main navigation">
          <Link href="/courses" className="hover:text-indigo-600">Explore courses</Link>
          {user ? (
            <>
              <Link href="/dashboard" className="hover:text-indigo-600">Dashboard</Link>
              <button onClick={logout} className="rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">Log out</button>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-indigo-600">Log in</Link>
              <Link href="/register" className="rounded-lg bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700">Get started</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

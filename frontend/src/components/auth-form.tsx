"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api, saveSession, type User } from "@/lib/api";

type AuthResponse = { user: User; accessToken: string; refreshToken: string };

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  const isRegister = mode === "register";
  const passwordValid = password.length >= 8;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordInvalid = password.length > 0 ? !passwordValid : passwordTouched;
  const confirmInvalid = (confirmPassword.length > 0 && !passwordsMatch) || (confirmTouched && !confirmPassword);
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const nameValid = !isRegister || name.trim().length > 0;
  const canRegister = nameValid && emailValid && passwordValid && passwordsMatch;
  const strength = password.length < 8
    ? "Weak"
    : password.length >= 12 && [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(password)).length >= 3
      ? "Strong"
      : "Medium";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isRegister && !canRegister) return;
    setError("");
    setBusy(true);
    const payload = isRegister ? { name, email, password, confirmPassword } : { email, password };
    try {
      const response = await api<AuthResponse>(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify(payload) });
      saveSession(response.user, response.accessToken, response.refreshToken);
      router.push("/dashboard");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to continue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {isRegister && <label className="block text-sm font-medium text-slate-700">Full name<input name="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} className="form-input" autoComplete="name" /></label>}
      <label className="block text-sm font-medium text-slate-700">Email<input name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} className="form-input" autoComplete="email" /></label>
      <label className="block text-sm font-medium text-slate-700">
        Password
        <span className="relative block">
          <input name="password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} onBlur={() => setPasswordTouched(true)} required minLength={isRegister ? 8 : 1} maxLength={128} aria-invalid={isRegister && passwordInvalid} aria-describedby={isRegister ? "password-validation" : undefined} className={`form-input pr-16 ${isRegister && passwordInvalid ? "border-red-500 focus:border-red-500 focus:outline-red-200" : ""}`} autoComplete={isRegister ? "new-password" : "current-password"} />
          <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute inset-y-0 right-3 my-auto h-fit text-xs font-semibold text-indigo-700">{showPassword ? "Hide" : "Show"}</button>
        </span>
        {isRegister && <span id="password-validation" className="mt-1 block text-xs">
          {passwordInvalid ? <span className="text-red-700">{password ? "Password must contain at least 8 characters." : "Password is required."}</span> : <span className="text-slate-500">At least 8 characters. Strength: <strong className={strength === "Strong" ? "text-emerald-700" : strength === "Medium" ? "text-amber-700" : "text-red-700"}>{strength}</strong></span>}
        </span>}
      </label>
      {isRegister && <label className="block text-sm font-medium text-slate-700">
        Confirm Password
        <span className="relative block">
          <input name="confirmPassword" type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} onBlur={() => setConfirmTouched(true)} required maxLength={128} aria-invalid={confirmInvalid} aria-describedby="confirm-password-validation" className={`form-input pr-16 ${confirmInvalid ? "border-red-500 focus:border-red-500 focus:outline-red-200" : ""}`} autoComplete="new-password" />
          <button type="button" onClick={() => setShowConfirmPassword((visible) => !visible)} aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"} className="absolute inset-y-0 right-3 my-auto h-fit text-xs font-semibold text-indigo-700">{showConfirmPassword ? "Hide" : "Show"}</button>
        </span>
        {confirmInvalid && <span id="confirm-password-validation" className="mt-1 block text-xs text-red-700">{confirmPassword ? "Passwords do not match." : "Confirm Password is required."}</span>}
        {!confirmInvalid && <span id="confirm-password-validation" className="sr-only">Re-enter your password to confirm it.</span>}
      </label>}
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <button disabled={busy || (isRegister && !canRegister)} className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
        {busy ? "Please wait..." : isRegister ? "Create account" : "Log in"}
      </button>
      <p className="text-center text-sm text-slate-600">
        {isRegister ? "Already registered? " : "New to EduSphere? "}
        <Link className="font-semibold text-indigo-600 hover:underline" href={isRegister ? "/login" : "/register"}>{isRegister ? "Log in" : "Create an account"}</Link>
      </p>
    </form>
  );
}

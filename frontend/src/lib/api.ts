export const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
export async function api(path: string, opts: any = {}) {
  const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
  const res = await fetch(`${API}${path}`, { ...opts, headers: { "Content-Type":"application/json", ...(token?{Authorization:`Bearer ${token}`}:{}), ...(opts.headers||{}) } });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

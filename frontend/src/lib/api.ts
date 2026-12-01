export const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export type User = {
  id: string;
  email: string;
  name: string;
  role: "LEARNER" | "INSTRUCTOR" | "COURSE_AUTHOR" | "ASSESSOR" | "ADMIN";
};

const sessionChangedEvent = "edusphere:session-changed";
let refreshRequest: Promise<string | null> | null = null;

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

async function responseBody(response: Response): Promise<Record<string, unknown>> {
  const body: unknown = await response.json().catch(() => ({}));
  return body && typeof body === "object" ? body as Record<string, unknown> : {};
}

function notifySessionChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(sessionChangedEvent));
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshRequest) return refreshRequest;
  const refreshToken = localStorage.getItem("refreshToken");
  if (!refreshToken) return null;

  refreshRequest = fetch(`${API}/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  }).then(async (response) => {
    const body = await responseBody(response);
    if (!response.ok || typeof body.accessToken !== "string" || typeof body.refreshToken !== "string") {
      clearSession();
      return null;
    }
    localStorage.setItem("accessToken", body.accessToken);
    localStorage.setItem("refreshToken", body.refreshToken);
    return body.accessToken;
  }).finally(() => {
    refreshRequest = null;
  });
  return refreshRequest;
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
  const send = (accessToken: string | null) => fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...options.headers,
    },
  });

  let response = await send(token);
  if (
    response.status === 401 &&
    typeof window !== "undefined" &&
    !path.startsWith("/api/auth/") &&
    localStorage.getItem("refreshToken")
  ) {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken) response = await send(refreshedToken);
  }

  const body = await responseBody(response);
  if (!response.ok) {
    const message = response.status >= 500
      ? "We couldn't complete your request. Please try again."
      : typeof body.error === "string" ? body.error : `Request failed (${response.status}).`;
    throw new ApiError(message, response.status);
  }
  return body as T;
}

export function saveSession(user: User, accessToken: string, refreshToken: string) {
  localStorage.setItem("user", JSON.stringify(user));
  localStorage.setItem("accessToken", accessToken);
  localStorage.setItem("refreshToken", refreshToken);
  notifySessionChanged();
}

export function readSession(): User | null {
  try {
    const user = localStorage.getItem("user");
    if (!user) return null;
    const parsed: unknown = JSON.parse(user);
    if (
      !parsed || typeof parsed !== "object" ||
      typeof (parsed as User).id !== "string" ||
      typeof (parsed as User).email !== "string" ||
      typeof (parsed as User).name !== "string" ||
      !["LEARNER", "INSTRUCTOR", "COURSE_AUTHOR", "ASSESSOR", "ADMIN"].includes((parsed as User).role)
    ) return null;
    return parsed as User;
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem("user");
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  notifySessionChanged();
}

export function updateStoredUser(user: User) {
  localStorage.setItem("user", JSON.stringify(user));
  notifySessionChanged();
}

export { sessionChangedEvent };

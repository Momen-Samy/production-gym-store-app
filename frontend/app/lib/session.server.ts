import type { UserRole } from "@ox/backend/contracts";
import { data, redirect } from "react-router";
import { apiRaw } from "./api.server";
import type { BackendAuthUser } from "./backend-types.server";

export type Session = {
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: UserRole;
    isAnonymous: boolean;
  };
};

type BetterAuthSessionResponse = {
  user?: BackendAuthUser;
} | null;

export async function getRawSession(request: Request): Promise<Session | null> {
  try {
    const res = await apiRaw(request, "/api/auth/get-session");
    if (!res.ok) return null;
    const text = await res.text();
    if (!text) return null;
    const payload = JSON.parse(text) as BetterAuthSessionResponse;
    const user = payload?.user;
    if (!user) return null;
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone ?? null,
        role: user.role === "admin" ? "admin" : "user",
        isAnonymous: Boolean(user.isAnonymous),
      },
    };
  } catch {
    return null;
  }
}

export async function getSession(request: Request): Promise<Session | null> {
  const session = await getRawSession(request);
  if (!session || session.user.isAnonymous) return null;
  return session;
}

function cleanNextPath(request: Request) {
  const url = new URL(request.url);
  const pathname =
    url.pathname === "/_root.data" ? "/" : url.pathname.replace(/\.data$/, "") || "/";
  url.searchParams.delete("_routes");
  const query = url.searchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}

function redirectToLogin(request: Request) {
  return redirect(`/login?next=${encodeURIComponent(cleanNextPath(request))}`);
}

export async function requireUser(request: Request): Promise<Session["user"]> {
  const session = await getSession(request);
  if (!session) throw redirectToLogin(request);
  return session.user;
}

export async function requireAdmin(request: Request): Promise<Session["user"]> {
  const user = await requireUser(request);
  if (user.role !== "admin") throw data(null, { status: 404 });
  return user;
}

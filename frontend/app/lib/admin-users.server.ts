import {
  ADMIN_USERS_PAGE_SIZE,
  type AdminUser,
  type AdminUserList,
  type AdminUserOrderStats,
  adminUsersQuery,
  ERROR_CODES,
  type UserRole,
} from "@ox/backend/contracts";
import { data } from "react-router";
import { api, apiRaw } from "./api.server";
import { ApiError } from "./api-error.server";
import type { BackendAuthUser, BackendUserOrderStats } from "./backend-types.server";
import { paginate } from "./paginate";
import { parseQuery } from "./request.server";
import { requireAdmin } from "./session.server";

const LIST_USERS_BATCH_SIZE = 100;

const EMPTY_ORDER_STATS: AdminUserOrderStats = {
  total: 0,
  delivered: 0,
  returned: 0,
  canceled: 0,
};

type ListUsersResponse = {
  users?: BackendAuthUser[];
  total?: number;
};

const normalizePhone = (value: string) => value.replace(/[\s+-]/g, "").replace(/^(20|0020)/, "0");

async function fetchUsersBatch(request: Request, offset: number): Promise<ListUsersResponse> {
  const res = await apiRaw(
    request,
    `/api/auth/admin/list-users?limit=${LIST_USERS_BATCH_SIZE}&offset=${offset}`,
  );
  if (!res.ok) {
    throw new ApiError(res.status, ERROR_CODES.INTERNAL_ERROR, "Couldn't load users");
  }
  return (await res.json()) as ListUsersResponse;
}

async function fetchAllAuthUsers(request: Request): Promise<BackendAuthUser[]> {
  const first = await fetchUsersBatch(request, 0);
  const firstUsers = first.users ?? [];
  const total = first.total ?? firstUsers.length;
  if (firstUsers.length >= total) {
    return firstUsers;
  }

  const offsets: number[] = [];
  for (let offset = LIST_USERS_BATCH_SIZE; offset < total; offset += LIST_USERS_BATCH_SIZE) {
    offsets.push(offset);
  }
  const rest = await Promise.all(offsets.map((offset) => fetchUsersBatch(request, offset)));
  return [...firstUsers, ...rest.flatMap((batch) => batch.users ?? [])];
}

export async function getAdminUsers(request: Request): Promise<AdminUserList> {
  const currentAdmin = await requireAdmin(request);
  const query = parseQuery(request, adminUsersQuery);
  const rawUsers = await fetchAllAuthUsers(request);
  const needle = query.q?.toLowerCase();
  const qDigits = query.q ? normalizePhone(query.q) : undefined;
  const hasPhoneDigits = qDigits !== undefined && /^\d+$/.test(qDigits);

  const matches = rawUsers
    .filter((u) => !u.isAnonymous)
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone ?? "",
      role: (u.role === "admin" ? "admin" : "user") as UserRole,
      createdAt: u.createdAt ?? new Date().toISOString(),
      isSelf: u.id === currentAdmin.id,
    }))
    .filter(
      (u) =>
        (!query.role || u.role === query.role) &&
        (!needle ||
          u.name.toLowerCase().includes(needle) ||
          u.email.toLowerCase().includes(needle) ||
          (hasPhoneDigits && normalizePhone(u.phone).includes(qDigits))),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const { items, ...paging } = paginate(matches, query.page, ADMIN_USERS_PAGE_SIZE);
  const statsMap = new Map<string, AdminUserOrderStats>();

  if (items.length > 0) {
    const userIdsParam = items.map((u) => u.id).join(",");
    const { stats } = await api<{ stats: BackendUserOrderStats[] }>(
      request,
      `/api/orders/stats/users?userIds=${encodeURIComponent(userIdsParam)}`,
    );
    for (const s of stats) {
      statsMap.set(s.userId, {
        total: s.total,
        delivered: s.delivered,
        returned: s.returned,
        canceled: s.canceled,
      });
    }
  }

  const users: AdminUser[] = items.map(({ phone: _phone, ...u }) => ({
    ...u,
    orderStats: statsMap.get(u.id) ?? EMPTY_ORDER_STATS,
  }));

  return { users, ...paging };
}

export async function setAdminUserRole(
  request: Request,
  id: string,
  role: UserRole,
): Promise<void> {
  const currentAdmin = await requireAdmin(request);
  if (id === currentAdmin.id) {
    throw new ApiError(409, ERROR_CODES.CANNOT_CHANGE_OWN_ROLE, "You can't change your own role.");
  }
  const res = await apiRaw(request, "/api/auth/admin/set-role", {
    method: "POST",
    body: JSON.stringify({ userId: id, role }),
  });
  if (res.status === 404) throw data(null, { status: 404 });
  if (!res.ok) {
    throw new ApiError(res.status, ERROR_CODES.SAVE_FAILED, "Couldn't update role");
  }
}

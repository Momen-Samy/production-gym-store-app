import { ADMIN_USERS_PAGE_SIZE, type AdminUser, adminSetRoleBody } from "@ox/backend/contracts";
import { data, useFetcher, useSearchParams } from "react-router";
import { AdminRouteError } from "~/components/admin/route-error";
import { SearchBar } from "~/components/admin/search-bar";
import { FilterPills } from "~/components/layout/filter-pills";
import { PageHeader } from "~/components/layout/page-header";
import { Pagination } from "~/components/layout/pagination";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "~/components/ui/avatar";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/components/ui/card";
import { Empty, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { FieldError } from "~/components/ui/field";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "~/components/ui/item";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { getAdminUsers, setAdminUserRole } from "~/lib/admin-users.server";
import { apiOrFieldErrors } from "~/lib/api-error.server";
import { formatDate, pluralize } from "~/lib/format";
import { adminTitle } from "~/lib/store-info";
import { useListUrl } from "~/lib/url";
import { useFormResult } from "~/lib/use-form-result";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/users";

export function meta(_: Route.MetaArgs) {
  return [{ title: adminTitle("Users") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return getAdminUsers(request);
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const id = form.get("id");
  const body = adminSetRoleBody.safeParse({ role: form.get("role") });
  if (typeof id !== "string" || !id || !body.success)
    return data({ error: "Unknown action." }, { status: 400 });
  const result = await apiOrFieldErrors(() => setAdminUserRole(request, id, body.data.role), {
    CANNOT_CHANGE_OWN_ROLE: "You can't change your own role.",
  });
  if (!result.ok) return result.response;
  return { ok: true as const };
}

const roleFilters = [
  { value: null, label: "All" },
  { value: "user", label: "Customers" },
  { value: "admin", label: "Admins" },
] as const;

const statTone = {
  delivered: "bg-status-delivered/10 text-status-delivered",
  returned: "bg-status-refused/10 text-status-refused",
  canceled: "bg-status-cancelled/10 text-status-cancelled",
} as const;

export default function Users({
  loaderData: { users, total, page, pageCount },
}: Route.ComponentProps) {
  const [params] = useSearchParams();
  const role = params.get("role");
  const q = params.get("q") ?? "";
  const fetcher = useFetcher<typeof action>();
  const { busy, error } = useFormResult(fetcher);
  const { hrefFor, pageHref } = useListUrl();
  const rangeStart = (page - 1) * ADMIN_USERS_PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * ADMIN_USERS_PAGE_SIZE, total);

  const pills = roleFilters.map((f) => ({
    key: f.label,
    label: f.label,
    to: hrefFor({ role: f.value, q: null }),
    active: f.value === null ? !role && !q : role === f.value,
  }));

  const change = (user: AdminUser) => {
    void fetcher.submit(
      { id: user.id, role: user.role === "admin" ? "user" : "admin" },
      { method: "post" },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Users" />

      <div className="flex flex-col gap-4">
        <SearchBar
          value={q}
          label="Search users"
          placeholder="Name, email or phone"
          carry={{ role }}
          debounceMs={300}
        />
        <FilterPills items={pills} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{pluralize(total, "user")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <FieldError>{error}</FieldError>
          {users.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{q || role ? "No matching users" : "No users yet"}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader className="max-lg:hidden">
                <TableRow>
                  <TableHead className="text-center">User</TableHead>
                  <TableHead className="text-center">Role</TableHead>
                  <TableHead className="text-center">Joined</TableHead>
                  <TableHead className="text-center">Orders</TableHead>
                  <TableHead className="text-center">Delivered</TableHead>
                  <TableHead className="text-center">Returned</TableHead>
                  <TableHead className="text-center">Canceled</TableHead>
                  <TableHead className="text-center">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <Row key={u.id} user={u} busy={busy} onConfirm={() => change(u)} />
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {total > 0 ? (
          <CardFooter className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-muted-foreground text-sm tabular-nums">
              Showing {rangeStart}–{rangeEnd} of {total}
            </span>
            <Pagination page={page} pageCount={pageCount} hrefFor={pageHref} alwaysShow />
          </CardFooter>
        ) : null}
      </Card>
    </div>
  );
}

function OrderStatCell({ count, tone }: { count: number; tone: keyof typeof statTone }) {
  if (count === 0) {
    return <span className="text-muted-foreground tabular-nums">0</span>;
  }
  return (
    <Badge
      variant="secondary"
      className={cn("min-w-8 justify-center tabular-nums", statTone[tone])}
    >
      {count}
    </Badge>
  );
}

function OrderStatPill({
  label,
  count,
  tone,
}: {
  label: string;
  count: number;
  tone: keyof typeof statTone;
}) {
  return (
    <Badge
      variant={count > 0 ? "secondary" : "outline"}
      className={cn("tabular-nums", count > 0 ? statTone[tone] : "text-muted-foreground")}
    >
      {label}: {count}
    </Badge>
  );
}

function RoleAction({
  user: u,
  busy,
  onConfirm,
}: {
  user: AdminUser;
  busy: boolean;
  onConfirm: () => void;
}) {
  const isAdmin = u.role === "admin";
  const label = `${isAdmin ? "Remove admin from" : "Make admin"} ${u.name}`;

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="outline" disabled={busy} aria-label={label} />}>
        {isAdmin ? "Remove admin" : "Make admin"}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{isAdmin ? "Remove admin?" : "Make admin?"}</AlertDialogTitle>
          <AlertDialogDescription>
            {u.name} ({u.email})
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Confirm</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

function Row({
  user: u,
  busy,
  onConfirm,
}: {
  user: AdminUser;
  busy: boolean;
  onConfirm: () => void;
}) {
  const isAdmin = u.role === "admin";
  const { total, delivered, returned, canceled } = u.orderStats;

  return (
    <TableRow>
      <TableCell className="whitespace-normal">
        <Item size="xs" className="p-0">
          <ItemMedia>
            <Avatar>
              <AvatarFallback>{initials(u.name)}</AvatarFallback>
            </Avatar>
          </ItemMedia>
          <ItemContent>
            <ItemTitle className="break-all">
              {u.name}
              {u.isSelf ? <span className="text-muted-foreground font-normal">(you)</span> : null}
            </ItemTitle>
            <ItemDescription className="break-all">{u.email}</ItemDescription>
            <ItemDescription className="lg:hidden">
              {isAdmin ? "Admin" : "Customer"} · {formatDate(u.createdAt)}
            </ItemDescription>
            <div className="flex flex-wrap items-center gap-1.5 lg:hidden">
              <Badge variant="outline" className="font-semibold tabular-nums">
                {pluralize(total, "order")}
              </Badge>
              <OrderStatPill label="Delivered" count={delivered} tone="delivered" />
              <OrderStatPill label="Returned" count={returned} tone="returned" />
              <OrderStatPill label="Canceled" count={canceled} tone="canceled" />
            </div>
            {u.isSelf ? null : (
              <div className="lg:hidden">
                <RoleAction user={u} busy={busy} onConfirm={onConfirm} />
              </div>
            )}
          </ItemContent>
        </Item>
      </TableCell>
      <TableCell className={cn("hidden text-center lg:table-cell", isAdmin && "font-semibold")}>
        {isAdmin ? "Admin" : "Customer"}
      </TableCell>
      <TableCell className="text-muted-foreground hidden text-center lg:table-cell">
        {formatDate(u.createdAt)}
      </TableCell>
      <TableCell className="hidden text-center font-semibold tabular-nums lg:table-cell">
        {total}
      </TableCell>
      <TableCell className="hidden text-center lg:table-cell">
        <OrderStatCell count={delivered} tone="delivered" />
      </TableCell>
      <TableCell className="hidden text-center lg:table-cell">
        <OrderStatCell count={returned} tone="returned" />
      </TableCell>
      <TableCell className="hidden text-center lg:table-cell">
        <OrderStatCell count={canceled} tone="canceled" />
      </TableCell>
      <TableCell className="hidden text-center lg:table-cell">
        {u.isSelf ? null : <RoleAction user={u} busy={busy} onConfirm={onConfirm} />}
      </TableCell>
    </TableRow>
  );
}

export function ErrorBoundary() {
  return <AdminRouteError title="Users" message="Couldn't load the users" />;
}

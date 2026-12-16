import { type AdminReview, REVIEW_STATUSES, type ReviewStatus } from "@ox/backend/contracts";
import { useState } from "react";
import { data, useFetcher, useSearchParams } from "react-router";
import { AdminRouteError } from "~/components/admin/route-error";
import { SearchBar } from "~/components/admin/search-bar";
import { FilterPills } from "~/components/layout/filter-pills";
import { PageHeader } from "~/components/layout/page-header";
import { Pagination } from "~/components/layout/pagination";
import { Stars } from "~/components/product/stars";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/components/ui/card";
import { Empty, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { FieldError } from "~/components/ui/field";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemHeader,
  ItemSeparator,
} from "~/components/ui/item";
import { getAdminReviews, moderateAdminReview } from "~/lib/admin-reviews.server";
import { formatDate, pluralize } from "~/lib/format";
import { adminTitle } from "~/lib/store-info";
import { useListUrl } from "~/lib/url";
import { useFormResult } from "~/lib/use-form-result";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/reviews";

export function meta(_: Route.MetaArgs) {
  return [{ title: adminTitle("Reviews") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return getAdminReviews(request);
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const intent = form.get("intent");
  const id = String(form.get("id") ?? "").trim();
  if ((intent !== "approve" && intent !== "reject") || !id)
    return data({ error: "Unknown action." }, { status: 400 });
  await moderateAdminReview(request, id, intent === "approve" ? "approved" : "rejected");
  return { ok: true as const };
}

const LONG_BODY = 220;

export default function Reviews({ loaderData: list }: Route.ComponentProps) {
  const [params] = useSearchParams();
  const status = (REVIEW_STATUSES as readonly string[]).includes(params.get("status") ?? "")
    ? (params.get("status") as ReviewStatus)
    : "pending";
  const q = params.get("q") ?? "";

  const { hrefFor, pageHref } = useListUrl();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Reviews" />

      <div className="flex flex-col gap-4">
        <SearchBar
          value={q}
          label="Search reviews"
          placeholder="Product or author"
          carry={{ status: params.get("status") ? status : null }}
        />
        <FilterPills
          items={REVIEW_STATUSES.map((s) => ({
            key: s,
            label: s,
            to: hrefFor({ status: s === "pending" ? null : s }),
            active: status === s,
            count: list.counts[s],
            capitalize: true,
          }))}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{pluralize(list.total, "review")}</CardTitle>
        </CardHeader>
        <CardContent>
          {list.reviews.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{emptyReviewsMessage(q, status)}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <ItemGroup className="gap-0">
              {list.reviews.map((r, i) => (
                <div key={r.id}>
                  {i > 0 ? <ItemSeparator className="my-6" /> : null}
                  <ReviewRow review={r} />
                </div>
              ))}
            </ItemGroup>
          )}
        </CardContent>
        {list.pageCount > 1 ? (
          <CardFooter>
            <Pagination page={list.page} pageCount={list.pageCount} hrefFor={pageHref} />
          </CardFooter>
        ) : null}
      </Card>
    </div>
  );
}

function emptyReviewsMessage(q: string, status: string) {
  if (q) return "No matching reviews";
  if (status === "pending") return "Nothing to approve";
  return `No ${status} reviews`;
}

function ReviewRow({ review: r }: { review: AdminReview }) {
  const fetcher = useFetcher<typeof action>();
  const [expanded, setExpanded] = useState(false);
  const { busy, error } = useFormResult(fetcher);
  const long = r.body.length > LONG_BODY || r.body.includes("\n");

  return (
    <Item className={cn("p-0", busy && "opacity-50")}>
      <ItemHeader>
        <Stars rating={r.rating} />
        <time dateTime={r.createdAt} className="text-muted-foreground shrink-0">
          {formatDate(r.createdAt)}
        </time>
      </ItemHeader>
      <ItemContent>
        <ItemDescription className="line-clamp-2 break-words">
          <span className="text-foreground font-semibold">{r.authorName}</span> on {r.productName}
        </ItemDescription>
        <p className={cn("break-words whitespace-pre-line", long && !expanded && "line-clamp-3")}>
          {r.body}
        </p>
        {long ? (
          <Button
            type="button"
            variant="link"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            className="h-auto w-fit p-0"
          >
            {expanded ? "Show less" : "Read more"}
          </Button>
        ) : null}
      </ItemContent>
      <ItemFooter className="justify-start">
        <fetcher.Form method="post" className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={r.id} />
          <ItemActions>
            {r.status !== "approved" && (
              <Button type="submit" name="intent" value="approve" disabled={busy}>
                Approve
              </Button>
            )}
            {r.status !== "rejected" && (
              <Button
                type="submit"
                name="intent"
                value="reject"
                variant="destructive"
                disabled={busy}
              >
                Reject
              </Button>
            )}
          </ItemActions>
          <FieldError>{error}</FieldError>
        </fetcher.Form>
      </ItemFooter>
    </Item>
  );
}

export function ErrorBoundary() {
  return <AdminRouteError title="Reviews" message="Couldn't load the reviews" />;
}

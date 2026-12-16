import type { PendingReview } from "@ox/backend/contracts";
import { Link } from "react-router";
import { Stars } from "~/components/product/stars";
import { Button } from "~/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Empty, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemHeader } from "~/components/ui/item";

export function PendingReviews({ items, total }: { items: PendingReview[]; total: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Reviews to approve</CardTitle>
        {total > 0 ? (
          <CardAction>
            <Button variant="link" nativeButton={false} render={<Link to="/admin/reviews" />}>
              Review all
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No reviews to approve</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <ItemGroup className="gap-0">
            {items.map((r) => (
              <Item key={r.id} size="sm" render={<Link to="/admin/reviews" />}>
                <ItemHeader>
                  <Stars rating={r.rating} />
                  <span className="text-muted-foreground truncate">
                    {r.authorName} · {r.productName}
                  </span>
                </ItemHeader>
                <ItemContent>
                  <ItemDescription>{r.body}</ItemDescription>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>
        )}
      </CardContent>
    </Card>
  );
}

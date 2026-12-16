import type { LowStockVariant } from "@ox/backend/contracts";
import { Link } from "react-router";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Empty, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "~/components/ui/item";

export function LowStock({ items, total }: { items: LowStockVariant[]; total: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Low stock</CardTitle>
        {total > 0 ? (
          <CardAction>
            <Button
              variant="link"
              nativeButton={false}
              render={<Link to="/admin/products?stock=low" />}
            >
              View all
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Nothing running low</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <ItemGroup className="gap-0">
            {items.map((v) => (
              <Item
                key={`${v.productId}-${v.size}-${v.color}`}
                size="sm"
                render={<Link to={`/admin/products/${v.productId}`} />}
              >
                <ItemContent>
                  <ItemTitle>{v.productName}</ItemTitle>
                  <ItemDescription>
                    {[v.size, v.color].filter(Boolean).join(" / ") || "Single variant"}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Badge variant={v.stock <= 0 ? "destructive" : "secondary"}>{v.stock}</Badge>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        )}
      </CardContent>
    </Card>
  );
}

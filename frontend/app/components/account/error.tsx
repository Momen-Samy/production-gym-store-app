import { Link } from "react-router";
import { Button } from "~/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { useIsNotFound } from "~/lib/route-error";

export function AccountError({ notFound }: { notFound?: string }) {
  const missing = useIsNotFound() && Boolean(notFound);
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyTitle>{missing ? notFound : "Couldn't load this page"}</EmptyTitle>
      </EmptyHeader>
      {missing ? null : (
        <EmptyContent>
          <Button nativeButton={false} render={<Link to="." reloadDocument />} variant="outline">
            Try again
          </Button>
        </EmptyContent>
      )}
    </Empty>
  );
}

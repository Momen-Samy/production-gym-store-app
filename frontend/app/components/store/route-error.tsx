import { Link } from "react-router";
import { Container } from "~/components/layout/container";
import { SectionTitle } from "~/components/layout/section-title";
import { Button } from "~/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { useIsNotFound } from "~/lib/route-error";
import { NOINDEX } from "~/lib/seo";

type RouteErrorAction = {
  to: string;
  label: string;
};

export function StoreRouteError({
  message,
  notFound,
  action,
}: {
  message: string;
  notFound?: { message: string; action?: RouteErrorAction };
  action?: RouteErrorAction;
}) {
  const isNotFound = useIsNotFound();
  const missing = isNotFound ? notFound : undefined;
  const target = missing ? (missing.action ?? action) : action;

  return (
    <Container className="py-16 md:py-24">
      <meta name="robots" content={NOINDEX} />
      <Empty>
        <EmptyHeader>
          <EmptyTitle>
            <SectionTitle as="h1">{missing?.message ?? message}</SectionTitle>
          </EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          <Button
            nativeButton={false}
            render={target ? <Link to={target.to} /> : <Link to="." reloadDocument />}
          >
            {target ? target.label : "Try again"}
          </Button>
        </EmptyContent>
      </Empty>
    </Container>
  );
}

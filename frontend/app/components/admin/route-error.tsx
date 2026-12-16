import { Link } from "react-router";
import { BackLink } from "~/components/layout/back-link";
import { PageHeader } from "~/components/layout/page-header";
import { Button } from "~/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { useIsNotFound } from "~/lib/route-error";

export function AdminRouteError({
  title,
  message,
  retry = ".",
  back,
  notFound,
}: {
  title: string;
  message: string;
  retry?: string;
  back?: { to: string; label: string };
  notFound?: { message: string; to: string; label: string };
}) {
  const missing = useIsNotFound() ? notFound : undefined;

  return (
    <div className="flex flex-col gap-6">
      {back ? <BackLink to={back.to}>{back.label}</BackLink> : null}
      <PageHeader title={title} />
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>{missing === undefined ? message : missing.message}</EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          <Button
            nativeButton={false}
            render={<Link to={missing ? missing.to : retry} reloadDocument={!missing} />}
          >
            {missing ? missing.label : "Try again"}
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  );
}

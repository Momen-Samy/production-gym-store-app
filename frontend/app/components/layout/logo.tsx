import { Link, useRouteLoaderData } from "react-router";
import { LOGO_URL } from "~/lib/assets";
import { STORE_NAME } from "~/lib/store-info";
import { cn } from "~/lib/utils";
import type { loader as storeLayoutLoader } from "~/routes/store/layout";

export function Logo({
  className,
  to = "/",
  onClick,
}: {
  className?: string;
  to?: string;
  onClick?: () => void;
}) {
  const layoutData = useRouteLoaderData<typeof storeLayoutLoader>("routes/store/layout");
  const src = layoutData?.settings.logoUrl || LOGO_URL;

  return (
    <Link to={to} onClick={onClick} className={cn("inline-flex shrink-0 items-center", className)}>
      <img src={src} alt={STORE_NAME} width={200} height={84} className="h-9 w-auto" />
    </Link>
  );
}

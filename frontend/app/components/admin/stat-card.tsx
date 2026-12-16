import type { IconSvgElement } from "@hugeicons/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "react-router";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";

export function StatCard({
  to,
  label,
  value,
  icon,
}: {
  to: string;
  label: string;
  value: number;
  icon: IconSvgElement;
}) {
  return (
    <Link to={to} className="block h-full rounded-2xl">
      <Card className="hover:bg-muted h-full transition-colors max-sm:[--card-spacing:--spacing(4)]">
        <CardHeader>
          <CardDescription className="text-sm sm:text-base">{label}</CardDescription>
          <CardAction>
            <HugeiconsIcon icon={icon} strokeWidth={1.5} className="text-brand" aria-hidden />
          </CardAction>
          <CardTitle className="font-heading text-3xl tabular-nums sm:text-4xl">{value}</CardTitle>
        </CardHeader>
      </Card>
    </Link>
  );
}

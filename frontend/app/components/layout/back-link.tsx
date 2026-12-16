import { ArrowLeft02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "react-router";
import { Button } from "~/components/ui/button";

export function BackLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Button nativeButton={false} render={<Link to={to} />} variant="ghost" className="w-fit">
      <HugeiconsIcon icon={ArrowLeft02Icon} strokeWidth={1.5} data-icon="inline-start" />
      {children}
    </Button>
  );
}

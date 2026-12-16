import { Link } from "react-router";
import { Button } from "~/components/ui/button";

export type FilterPillItem = {
  key?: string;
  label: string;
  to: string;
  active: boolean;
  count?: number;
  capitalize?: boolean;
  preventScrollReset?: boolean;
};

export function FilterPills({ items }: { items: FilterPillItem[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Button
          key={item.key ?? item.label}
          nativeButton={false}
          render={
            <Link
              to={item.to}
              aria-current={item.active ? "page" : undefined}
              preventScrollReset={item.preventScrollReset}
            />
          }
          variant={item.active ? "default" : "outline"}
          className={item.capitalize ? "capitalize" : undefined}
        >
          {item.label}
          {item.count !== undefined && <span className="tabular-nums">{item.count}</span>}
        </Button>
      ))}
    </div>
  );
}

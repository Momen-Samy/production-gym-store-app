import {
  DashboardSquare01Icon,
  Layers01Icon,
  Package01Icon,
  Settings01Icon,
  ShoppingBag01Icon,
  StarIcon,
  TruckIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";

export type AdminNavItem = {
  to: string;
  label: string;
  icon: IconSvgElement;
  count?: "pendingOrders" | "pendingReviews";
};

export const adminNav: AdminNavItem[] = [
  { to: "/admin", label: "Dashboard", icon: DashboardSquare01Icon },
  { to: "/admin/orders", label: "Orders", icon: ShoppingBag01Icon, count: "pendingOrders" },
  { to: "/admin/products", label: "Products", icon: Package01Icon },
  { to: "/admin/bundles", label: "Bundles", icon: Layers01Icon },
  { to: "/admin/reviews", label: "Reviews", icon: StarIcon, count: "pendingReviews" },
  { to: "/admin/shipping", label: "Shipping", icon: TruckIcon },
  { to: "/admin/settings", label: "Settings", icon: Settings01Icon },
  { to: "/admin/users", label: "Users", icon: UserGroupIcon },
];

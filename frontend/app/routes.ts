import { index, layout, type RouteConfig, route } from "@react-router/dev/routes";

export default [
  layout("routes/admin/layout.tsx", [
    route("admin", "routes/admin/dashboard.tsx"),
    route("admin/orders", "routes/admin/orders.tsx"),
    route("admin/orders/:number", "routes/admin/order.tsx"),
    route("admin/products", "routes/admin/products.tsx"),
    route("admin/products/:id", "routes/admin/product-edit.tsx"),
    route("admin/bundles", "routes/admin/bundles.tsx"),
    route("admin/bundles/:id", "routes/admin/bundle-edit.tsx"),
    route("admin/reviews", "routes/admin/reviews.tsx"),
    route("admin/users", "routes/admin/users.tsx"),
    route("admin/shipping", "routes/admin/shipping.tsx"),
    route("admin/settings", "routes/admin/settings.tsx"),
  ]),
  layout("routes/store/layout.tsx", [
    index("routes/store/home.tsx"),
    route("products", "routes/store/products.tsx"),
    route("products/:slug", "routes/store/product.tsx"),
    route("checkout", "routes/store/checkout.tsx"),
    route("order/:token", "routes/store/order.tsx"),
    layout("routes/account/layout.tsx", [
      route("account", "routes/account/profile.tsx"),
      route("account/orders", "routes/account/orders.tsx"),
      route("account/orders/:number", "routes/account/order.tsx"),
      route("account/addresses", "routes/account/addresses.tsx"),
    ]),
    route("*", "routes/store/not-found.tsx"),
  ]),
  layout("routes/auth/layout.tsx", [
    route("login", "routes/auth/login.tsx"),
    route("register", "routes/auth/register.tsx"),
    route("forgot-password", "routes/auth/forgot-password.tsx"),
    route("reset-password", "routes/auth/reset-password.tsx"),
  ]),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("robots.txt", "routes/robots.ts"),
  route("products/:slug/reviews", "routes/product-reviews.ts"),
  route("cart/quote", "routes/cart.quote.ts"),
  route("home/:section", "routes/home-section.ts"),
  route("admin/colors", "routes/admin/colors.ts"),
] satisfies RouteConfig;

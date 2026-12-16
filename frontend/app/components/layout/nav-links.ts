const navLinks = [
  { label: "Home", to: "/" },
  { label: "Products", to: "/products" },
  { label: "Bundles", to: "/#bundles" },
  { label: "Contact", to: "#contact" },
] as const;

export const visibleNavLinks = (hasContact: boolean) =>
  navLinks.filter((link) => hasContact || link.label !== "Contact");

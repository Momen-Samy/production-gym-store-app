import { useNavigation } from "react-router";

export function NavigationProgress() {
  const navigation = useNavigation();
  if (navigation.state !== "loading") return null;
  return (
    <div
      role="progressbar"
      aria-label="Loading"
      className="bg-brand animate-in fade-in fill-mode-backwards fixed inset-x-0 top-0 z-50 h-1 animate-pulse delay-200"
    />
  );
}

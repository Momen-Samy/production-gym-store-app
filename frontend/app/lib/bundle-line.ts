const BUNDLE_VARIANT_PREFIX = "bundle:";

export const isBundleVariantId = (variantId: string) => variantId.startsWith(BUNDLE_VARIANT_PREFIX);

export function bundleLineId(bundleId: string, picks: string[] = []): string {
  const base = `${BUNDLE_VARIANT_PREFIX}${bundleId}`;
  return picks.length > 0 ? `${base}:${[...picks].sort().join(",")}` : base;
}

export function parseBundleLineId(lineId: string): { bundleId: string; variantIds: string[] } {
  const [bundleId = "", picks = ""] = lineId.slice(BUNDLE_VARIANT_PREFIX.length).split(":");
  return { bundleId, variantIds: picks ? picks.split(",") : [] };
}

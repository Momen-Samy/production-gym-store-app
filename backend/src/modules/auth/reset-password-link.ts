export function normalizeResetPasswordLink(
  rawUrl: string,
  clientOrigin: string,
): string {
  const clientBase = new URL(clientOrigin);
  const parsed = new URL(rawUrl, clientBase);
  const callbackURL = parsed.searchParams.get("callbackURL");
  if (callbackURL && callbackURL.startsWith("/")) {
    parsed.searchParams.set(
      "callbackURL",
      new URL(callbackURL, clientBase).toString(),
    );
  }
  return `${clientBase.origin}${parsed.pathname}${parsed.search}${parsed.hash}`;
}

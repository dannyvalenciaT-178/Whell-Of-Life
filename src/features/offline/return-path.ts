export function returnPath(href: string): string {
  const { origin, searchParams } = new URL(href);
  const target = URL.parse(searchParams.get("volver") ?? "/", origin);
  return target?.origin === origin ? target.pathname + target.search : "/";
}

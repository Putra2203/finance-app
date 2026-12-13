const accountRoutes = new Set(["/home", "/activity", "/plan", "/wealth", "/assistant", "/settings", "/profile", "/notifications", "/onboarding"]);

export function accountDestination(value: unknown, fallback = "/home") {
  return typeof value === "string" && (accountRoutes.has(value) || /^\/(?:activity\/(?:wallets|transactions)|wealth\/goals|notifications\/open)\/[0-9a-f-]{36}$/i.test(value)) ? value : fallback;
}

// Where the app (login, sign-up, dashboards) lives. The public site parentvox.in shows only the landing page
// and sends people to the app's own address: dev.parentvox.in for the MVP, later prod.parentvox.in.
// Empty (local development) → same site.
const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");

export const appHref = (path: string) => `${APP_URL}${path}`;

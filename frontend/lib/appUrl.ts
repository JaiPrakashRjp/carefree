"use client";

import { useEffect, useState } from "react";

// Where the app (login, sign-up, dashboards) lives. The public site parentvox.in shows only the landing page
// and sends people to the app's own address: dev.parentvox.in for the MVP, later prod.parentvox.in.
// Empty (local development) → same site.
const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");

export const appHref = (path: string) => `${APP_URL}${path}`;

/** App sub-domains whose "home" is the public site: dev.parentvox.in → parentvox.in. */
const APP_SUBDOMAIN = /^(dev|prod)\./;

/**
 * The public home page. On the app's own address (dev. / prod.) that is the main site (parentvox.in);
 * anywhere else (parentvox.in itself, localhost) it is this site's "/". NEXT_PUBLIC_SITE_URL overrides it.
 */
export function useSiteHome(): string {
  const [home, setHome] = useState(process.env.NEXT_PUBLIC_SITE_URL || "/");
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SITE_URL) return;
    const { protocol, hostname, port } = window.location;
    if (APP_SUBDOMAIN.test(hostname)) {
      setHome(`${protocol}//${hostname.replace(APP_SUBDOMAIN, "")}${port ? `:${port}` : ""}/`);
    }
  }, []);
  return home;
}

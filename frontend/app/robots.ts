import type { MetadataRoute } from "next";
import { headers } from "next/headers";

const SITE_URL = "https://parentvox.in";

/** Only the public site (parentvox.in) is for search engines; the app addresses (dev./prod., localhost) are not. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  if (host !== "parentvox.in" && host !== "www.parentvox.in") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/login", "/signup", "/family", "/admin", "/api/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

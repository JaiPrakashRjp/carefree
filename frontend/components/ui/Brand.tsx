"use client";

import Image from "next/image";
import { useSiteHome } from "@/lib/appUrl";

/**
 * ParentVox logo (images in public/brand).
 * - "light" (default): icon + ParentVox, for white / light backgrounds
 * - "dark": white icon + white name, for the dark sidebars
 * - "full": logo with the "Care for your parents, always" tagline, e.g. on the login page
 */
export function Brand({ variant = "light" }: { variant?: "light" | "dark" | "full" }) {
  const home = useSiteHome(); // dev.parentvox.in → parentvox.in
  return (
    <a href={home} className={`brand brand-${variant}`} aria-label="ParentVox home">
      {variant === "dark" ? (
        <>
          <Image src="/brand/parentvox-mark-light.png" alt="" width={36} height={36} priority />
          <span>ParentVox</span>
        </>
      ) : variant === "full" ? (
        <Image src="/brand/parentvox-logo.png" alt="ParentVox: Care for your parents, always" width={240} height={57} priority />
      ) : (
        <Image src="/brand/parentvox-wordmark.png" alt="ParentVox" width={167} height={40} priority />
      )}
    </a>
  );
}

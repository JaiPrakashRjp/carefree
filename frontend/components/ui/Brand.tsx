import Image from "next/image";
import Link from "next/link";

/**
 * ParentVox logo (images in public/brand).
 * - "light" (default): icon + ParentVox, for white / light backgrounds
 * - "dark": white icon + white name, for the dark sidebars
 * - "full": logo with the "Care for you Always" tagline, e.g. on the login page
 */
export function Brand({ variant = "light" }: { variant?: "light" | "dark" | "full" }) {
  return (
    <Link href="/" className={`brand brand-${variant}`} aria-label="ParentVox home">
      {variant === "dark" ? (
        <>
          <Image src="/brand/parentvox-mark-light.png" alt="" width={36} height={36} priority />
          <span>ParentVox</span>
        </>
      ) : variant === "full" ? (
        <Image src="/brand/parentvox-logo.png" alt="ParentVox: Care for you Always" width={240} height={64} priority />
      ) : (
        <Image src="/brand/parentvox-wordmark.png" alt="ParentVox" width={165} height={44} priority />
      )}
    </Link>
  );
}

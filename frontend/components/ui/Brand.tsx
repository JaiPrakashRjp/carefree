import { HeartHandshake } from "lucide-react";
import Link from "next/link";

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="ParentVox home">
      <span className="brand-mark">
        <HeartHandshake size={18} />
      </span>
      ParentVox
    </Link>
  );
}

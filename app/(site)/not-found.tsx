import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-32 text-center">
      <p className="font-mono text-sm text-cyan-500">404 · record not found in gold layer</p>
      <h1 className="mt-4 text-4xl font-bold">Page not found</h1>
      <p className="mt-4 text-muted-foreground">It may have been unpublished or moved.</p>
      <Link href="/" className={buttonVariants({ className: "mt-8" })}>Back home</Link>
    </div>
  );
}

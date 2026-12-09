import Link from "next/link";
import { Database } from "lucide-react";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-screen place-items-center px-4 py-12">
      <div aria-hidden className="bg-grid absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
      <div aria-hidden className="absolute left-1/2 top-1/3 -z-10 h-80 w-[600px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[120px]" />
      <div className="w-full max-w-md">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2 font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-violet-600 to-cyan-500 text-white">
            <Database className="h-4 w-4" />
          </span>
          Admin
        </Link>
        <div className="glass glow rounded-2xl p-8">{children}</div>
      </div>
    </div>
  );
}

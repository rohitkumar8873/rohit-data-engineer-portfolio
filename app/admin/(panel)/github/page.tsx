import { requireAdmin } from "@/lib/auth";
import { AdminPageTitle } from "@/components/admin/page-title";
import { GithubSync } from "@/components/admin/github-sync";

export const metadata = { title: "GitHub Projects" };

export default async function GithubPage() {
  await requireAdmin();
  return (
    <>
      <AdminPageTitle
        title="GitHub Projects"
        description="Discover new and updated public repositories, import the ones you want, then review and publish them. Nothing is published automatically and your source code stays in each repository."
      />
      <GithubSync />
    </>
  );
}

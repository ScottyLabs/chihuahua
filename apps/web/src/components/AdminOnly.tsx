import { Link, Navigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { PageSkeleton } from "@/components/PageSkeleton";
import { useSession } from "@/lib/authClient";

/** Shows a page to organizers only. The server also checks access on every request. */
export function AdminOnly({ children }: { children: ReactNode }) {
  const { data: auth, isPending } = useSession();

  if (isPending) {
    return <PageSkeleton />;
  }

  if (!auth?.user) {
    return <Navigate to="/" />;
  }

  if (auth.user.role !== "admin") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        <p className="text-sm text-muted-foreground">You do not have access to this page.</p>
        <Link to="/" className="text-sm text-primary underline">
          Go home
        </Link>
      </div>
    );
  }

  return children;
}

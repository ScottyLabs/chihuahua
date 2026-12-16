import { createFileRoute, Navigate } from "@tanstack/react-router";

import { useUser } from "@/hooks/useUser";

export const Route = createFileRoute("/")({
  component: IndexComponent,
});

function IndexComponent() {
  const { role } = useUser();

  if (role === "admin") {
    return <Navigate to="/prizes" replace />;
  }

  return (
    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
      Home
    </div>
  );
}

import { useQueryClient } from "@tanstack/react-query";

/** Reload the prize list and any open prize after a change. */
export function useRefreshPrizes() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["get", "/admin/prizes"] }),
      queryClient.invalidateQueries({ queryKey: ["get", "/admin/prizes/{prizeId}"] }),
    ]);
}

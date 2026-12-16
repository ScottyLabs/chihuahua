import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useRefreshPrizes } from "@/hooks/useRefreshPrizes";
import { $api } from "@/lib/apiClient";

interface RemoveWinnerButtonProps {
  prizeId: number;
  prizeName: string;
  winnerId: number;
  email: string;
}

export function RemoveWinnerButton({
  prizeId,
  prizeName,
  winnerId,
  email,
}: RemoveWinnerButtonProps) {
  const refreshPrizes = useRefreshPrizes();
  const removeWinner = $api.useMutation("delete", "/admin/prizes/{prizeId}/winners/{winnerId}", {
    meta: { showsOwnError: true },
    onSuccess: refreshPrizes,
  });

  return (
    <ConfirmDialog
      trigger="Remove"
      triggerLabel={`Remove ${email}`}
      title="Remove this winner?"
      description={`${email} will no longer be a winner of “${prizeName}”.`}
      confirmLabel="Remove winner"
      isPending={removeWinner.isPending}
      error={removeWinner.error?.message}
      onConfirm={() => removeWinner.mutate({ params: { path: { prizeId, winnerId } } })}
      onOpenChange={() => removeWinner.reset()}
    />
  );
}

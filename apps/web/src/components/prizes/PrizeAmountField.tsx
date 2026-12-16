import { useState } from "react";

import { Input } from "@/components/ui/input";
import { useRefreshPrizes } from "@/hooks/useRefreshPrizes";
import { $api } from "@/lib/apiClient";

interface PrizeAmountFieldProps {
  prizeId: number;
  amountCents: number;
}

/** Saves the amount when the organizer presses Enter or leaves the field. */
export function PrizeAmountField({ prizeId, amountCents }: PrizeAmountFieldProps) {
  const saved = (amountCents / 100).toFixed(2);
  // Null while the field shows the saved amount.
  const [draft, setDraft] = useState<string | null>(null);
  const refreshPrizes = useRefreshPrizes();
  const updatePrize = $api.useMutation("patch", "/admin/prizes/{prizeId}", {
    meta: { showsOwnError: true },
    onSuccess: async () => {
      await refreshPrizes();
      setDraft(null);
    },
  });

  function save() {
    if (draft === null || updatePrize.isPending) return;
    if (draft === saved) {
      setDraft(null);
      updatePrize.reset();
      return;
    }
    updatePrize.mutate({ params: { path: { prizeId } }, body: { amount: draft } });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <label className="flex w-36 flex-col gap-1.5 text-sm font-medium">
        Prize value (USD)
        <Input
          inputMode="decimal"
          value={draft ?? saved}
          readOnly={updatePrize.isPending}
          aria-invalid={updatePrize.isError}
          onChange={(event) => {
            setDraft(event.target.value);
            if (!updatePrize.isIdle) updatePrize.reset();
          }}
          onBlur={save}
        />
      </label>
      {/* The fixed height keeps buttons below from moving while they are being clicked. */}
      <div className="mt-1.5 min-h-5 text-sm">
        {updatePrize.isError ? (
          <p role="alert" className="text-destructive">
            Not saved. {updatePrize.error.message}
          </p>
        ) : (
          <p role="status" className="text-muted-foreground">
            {updatePrize.isPending && "Saving…"}
            {updatePrize.isSuccess && "Saved"}
            {updatePrize.isIdle && "Changes save automatically."}
          </p>
        )}
      </div>
    </form>
  );
}

import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Input } from "@/components/ui/input";
import { useRefreshPrizes } from "@/hooks/useRefreshPrizes";
import { $api } from "@/lib/apiClient";
import { formatUsd } from "@/lib/utils";

interface DeletePrizeButtonProps {
  prize: {
    id: number;
    name: string;
    amountCents: number;
    winners: { id: number; email: string }[];
  };
}

// Browsers show repeated spaces as one, so organizers cannot see them to type them.
const collapseSpaces = (text: string) => text.trim().replace(/\s+/g, " ");

export function DeletePrizeButton({ prize }: DeletePrizeButtonProps) {
  const [typedName, setTypedName] = useState("");
  const navigate = useNavigate();
  const refreshPrizes = useRefreshPrizes();
  const deletePrize = $api.useMutation("delete", "/admin/prizes/{prizeId}", {
    meta: { showsOwnError: true },
    onSuccess: async () => {
      // Leave first, so that this page does not try to reload the deleted prize.
      await navigate({ to: "/prizes" });
      await refreshPrizes();
    },
  });
  const { winners } = prize;

  return (
    <ConfirmDialog
      trigger="Delete prize"
      title={`Delete “${prize.name}”?`}
      description={`This permanently deletes the ${formatUsd(prize.amountCents)} prize and its list of winners. It cannot be undone.`}
      confirmLabel="Delete this prize"
      confirmDisabled={collapseSpaces(typedName) !== collapseSpaces(prize.name)}
      isPending={deletePrize.isPending}
      error={deletePrize.error?.message}
      onConfirm={() => deletePrize.mutate({ params: { path: { prizeId: prize.id } } })}
      onOpenChange={() => {
        setTypedName("");
        deletePrize.reset();
      }}
    >
      {winners.length === 0 ? (
        <p>This prize has no winners.</p>
      ) : (
        <div>
          <p className="font-medium">
            {winners.length === 1
              ? "1 winner will lose this prize:"
              : `${winners.length} winners will lose this prize:`}
          </p>
          <ul className="mt-1 max-h-40 list-disc overflow-y-auto pl-5">
            {winners.map(({ id, email }) => (
              <li key={id} className="break-all">
                {email}
              </li>
            ))}
          </ul>
        </div>
      )}
      <label className="flex flex-col gap-1.5">
        <span>
          Type <strong className="break-words">{prize.name}</strong> to confirm
        </span>
        <Input
          autoComplete="off"
          value={typedName}
          onChange={(event) => setTypedName(event.target.value)}
        />
      </label>
    </ConfirmDialog>
  );
}

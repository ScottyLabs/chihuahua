import { type SubmitEvent, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRefreshPrizes } from "@/hooks/useRefreshPrizes";
import { $api } from "@/lib/apiClient";

export function AddPrizeForm() {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);
  const refreshPrizes = useRefreshPrizes();
  const addPrize = $api.useMutation("post", "/admin/prizes", {
    meta: { showsOwnError: true },
    onSuccess: async () => {
      setName("");
      setAmount("");
      nameRef.current?.focus();
      await refreshPrizes();
    },
  });

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    addPrize.mutate({ body: { name, amount } });
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex w-64 flex-col gap-1.5 text-sm font-medium">
          Prize name
          <Input
            ref={nameRef}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="flex w-36 flex-col gap-1.5 text-sm font-medium">
          Amount (USD)
          <Input
            required
            inputMode="decimal"
            placeholder="1000.00"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <Button type="submit" disabled={addPrize.isPending}>
          Add prize
        </Button>
      </div>
      {addPrize.isError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {addPrize.error.message || "Could not add the prize. Try again."}
        </p>
      )}
    </form>
  );
}

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRefreshPrizes } from "@/hooks/useRefreshPrizes";
import { $api } from "@/lib/apiClient";

export function AddWinnerForm({ prizeId }: { prizeId: number }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const refreshPrizes = useRefreshPrizes();
  const addWinner = $api.useMutation("post", "/admin/prizes/{prizeId}/winners", {
    meta: { showsOwnError: true },
    onSuccess: async () => {
      setEmail("");
      setName("");
      emailRef.current?.focus();
      await refreshPrizes();
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        addWinner.mutate({ params: { path: { prizeId } }, body: { email, name } });
      }}
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex w-64 flex-col gap-1.5 text-sm font-medium">
          Winner email
          <Input
            ref={emailRef}
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="flex w-64 flex-col gap-1.5 text-sm font-medium">
          Winner name (optional)
          <Input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <Button type="submit" disabled={addWinner.isPending}>
          Add winner
        </Button>
      </div>
      {addWinner.isError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {addWinner.error.message || "Could not add the winner. Try again."}
        </p>
      )}
    </form>
  );
}

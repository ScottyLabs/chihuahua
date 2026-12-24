import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "react-toastify";

import { Button } from "@/components/ui/button";
import { env } from "@/env.ts";
import { $api } from "@/lib/apiClient";
import { fillPaymentRequest, type Win } from "@/lib/paymentRequest";

/**
 * Downloads the payment request form with the "Purchase Details" filled in for one winner.
 * The PDF is filled in this browser.
 */
export function PaymentFormButton({ email }: { email: string }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const [templateResponse, { prizes }] = await Promise.all([
        fetch(`${env.VITE_SERVER_URL}/templates/payment-request`),
        // Use up-to-date prizes, since another organizer may have changed them.
        queryClient.fetchQuery({ ...$api.queryOptions("get", "/admin/prizes", {}), staleTime: 0 }),
      ]);
      if (!templateResponse.ok) {
        throw new Error("Could not load the payment request template.");
      }

      // Every prize this person won, including other prizes.
      const wins: Win[] = prizes
        .filter(({ winners }) => winners.some((winner) => winner.email === email))
        .map(({ name, amountCents, winners }) => ({
          prizeName: name,
          amountCents,
          winnerCount: winners.length,
        }));

      const pdf = await fillPaymentRequest(await templateResponse.arrayBuffer(), wins);
      const url = URL.createObjectURL(new Blob([new Uint8Array(pdf)], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `payment-request-${email.split("@")[0]}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the payment form.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={`Download payment form for ${email}`}
      disabled={busy}
      onClick={() => void download()}
    >
      {busy ? "Preparing…" : "Payment form"}
    </Button>
  );
}

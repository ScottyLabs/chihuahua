import { toast } from "react-toastify";

import { Button } from "@/components/ui/button";
import { useRefreshPrizes } from "@/hooks/useRefreshPrizes";
import { $api } from "@/lib/apiClient";

/** Emails one winner about every prize they won. */
export function SendEmailButton({ email }: { email: string }) {
  const refreshPrizes = useRefreshPrizes();
  const sendEmail = $api.useMutation("post", "/admin/emails/send", {
    onSuccess: async (result) => {
      if (result.sent) toast.success(`Email sent to ${email}.`);
      else toast.error(`Could not email ${email}: ${result.error ?? "unknown error"}`);
      await refreshPrizes();
    },
  });

  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={`Send email to ${email}`}
      disabled={sendEmail.isPending}
      onClick={() => sendEmail.mutate({ body: { email } })}
    >
      {sendEmail.isPending ? "Sending…" : "Send email"}
    </Button>
  );
}

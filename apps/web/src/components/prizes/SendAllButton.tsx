import { useState } from "react";
import { toast } from "react-toastify";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useRefreshPrizes } from "@/hooks/useRefreshPrizes";
import { $api } from "@/lib/apiClient";

interface SendAllButtonProps {
  winners: { email: string; lastEmailedAt: string | null }[];
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** Emails every winner, once each, about all of the prizes they won. */
export function SendAllButton({ winners }: SendAllButtonProps) {
  const [open, setOpen] = useState(false);
  const refreshPrizes = useRefreshPrizes();
  const sendAll = $api.useMutation("post", "/admin/emails/send-all", {
    meta: { showsOwnError: true },
    onSuccess: async ({ sent, failed }) => {
      setOpen(false);
      if (failed.length === 0) {
        toast.success(`Sent ${plural(sent, "email")}.`);
      } else {
        toast.error(
          `Sent ${plural(sent, "email")}. ${failed.length} failed; see each prize for details.`,
        );
      }
      await refreshPrizes();
    },
  });

  // People who won several prizes get one email that lists all of them.
  const lastEmailed = new Map<string, string | null>();
  for (const { email, lastEmailedAt } of winners) lastEmailed.set(email, lastEmailedAt);
  const recipients = lastEmailed.size;
  const alreadyEmailed = [...lastEmailed.values()].filter(Boolean).length;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        sendAll.reset();
      }}
      trigger="Send all emails"
      triggerVariant="default"
      triggerDisabled={recipients === 0}
      title={`Email ${plural(recipients, "winner")}?`}
      description="Each winner gets one email listing every prize they won."
      confirmLabel={`Send ${plural(recipients, "email")}`}
      confirmVariant="default"
      isPending={sendAll.isPending}
      error={sendAll.error?.message}
      onConfirm={() => sendAll.mutate({})}
    >
      {alreadyEmailed > 0 && (
        <p>
          {alreadyEmailed === recipients
            ? "Everyone has been emailed before and will get another email."
            : `${plural(alreadyEmailed, "winner")} have been emailed before and will get another email.`}
        </p>
      )}
    </ConfirmDialog>
  );
}

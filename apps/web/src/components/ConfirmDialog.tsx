import { AlertDialog } from "@base-ui/react/alert-dialog";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

interface ConfirmDialogProps {
  trigger: ReactNode;
  /** Names the trigger for screen readers when its text is not specific enough. */
  triggerLabel?: string;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  confirmDisabled?: boolean;
  isPending: boolean;
  error?: string | undefined;
  onConfirm: () => void;
  onOpenChange?: (open: boolean) => void;
  children?: ReactNode;
}

/** Asks before doing something that cannot be undone. */
export function ConfirmDialog({
  trigger,
  triggerLabel,
  title,
  description,
  confirmLabel,
  confirmDisabled = false,
  isPending,
  error,
  onConfirm,
  onOpenChange,
  children,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root onOpenChange={(open) => onOpenChange?.(open)}>
      <AlertDialog.Trigger
        render={<Button variant="destructive" size="sm" />}
        aria-label={triggerLabel}
      >
        {trigger}
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
        <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-xl bg-background p-6 text-sm shadow-xl outline-none">
          <AlertDialog.Title className="text-lg font-semibold break-words">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="break-words text-muted-foreground">
            {description}
          </AlertDialog.Description>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!confirmDisabled && !isPending) onConfirm();
            }}
          >
            {children}
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <AlertDialog.Close render={<Button variant="outline" />}>Cancel</AlertDialog.Close>
              <Button type="submit" variant="destructive" disabled={confirmDisabled || isPending}>
                {confirmLabel}
              </Button>
            </div>
          </form>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

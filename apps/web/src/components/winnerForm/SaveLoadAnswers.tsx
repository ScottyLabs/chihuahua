import { useId, useState } from "react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Input } from "@/components/ui/input";
import { BackupError, loadAnswers, MIN_PASSWORD_LENGTH, saveAnswers } from "@/lib/answersBackup";

import type { Answers } from "./answers";

function fileName(answers: Answers) {
  const name = `${answers.firstName}-${answers.lastName}`
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "")
    .replace(/^-+|-+$/g, "");
  return `prize-answers${name ? `-${name}` : ""}.json`;
}

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "new-password" | "current-password";
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <Input
        id={id}
        type="password"
        value={value}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

/** Saves the answers to an encrypted file on this device. */
function SaveAnswers({ answers }: { answers: Answers }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  function reset(next: boolean) {
    setOpen(next);
    setPassword("");
    setConfirm("");
    setError(undefined);
  }

  async function save() {
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      download(await saveAnswers(answers, password), fileName(answers));
      reset(false);
    } catch {
      setError("Your answers could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ConfirmDialog
      trigger="Save answers"
      triggerVariant="outline"
      confirmVariant="default"
      open={open}
      onOpenChange={reset}
      title="Save your answers"
      description={
        <>
          Your answers are saved to a file on this device, locked with a password you choose. Use it
          to continue later or on another device. We cannot recover the password, so keep it
          somewhere safe.
        </>
      }
      confirmLabel={busy ? "Saving…" : "Save file"}
      isPending={busy}
      error={error}
      onConfirm={() => void save()}
    >
      <PasswordField
        label="Password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
      />
      <PasswordField
        label="Confirm password"
        value={confirm}
        onChange={setConfirm}
        autoComplete="new-password"
      />
    </ConfirmDialog>
  );
}

/** Loads answers from a file saved earlier, replacing the answers on the page. */
function LoadAnswers({ onLoad }: { onLoad: (answers: Answers) => void }) {
  const fileId = useId();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  function reset(next: boolean) {
    setOpen(next);
    setFile(null);
    setPassword("");
    setError(undefined);
  }

  async function load() {
    if (!file) {
      setError("Choose your saved answers file.");
      return;
    }
    setBusy(true);
    try {
      onLoad(await loadAnswers(await file.text(), password));
      reset(false);
    } catch (caught) {
      setError(
        caught instanceof BackupError ? caught.message : "The file could not be read. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ConfirmDialog
      trigger="Load answers"
      triggerVariant="outline"
      confirmVariant="default"
      open={open}
      onOpenChange={reset}
      title="Load saved answers"
      description="Choose the file you saved and enter its password. This replaces any answers on this page."
      confirmLabel={busy ? "Loading…" : "Load answers"}
      isPending={busy}
      error={error}
      onConfirm={() => void load()}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={fileId} className="font-medium">
          Saved answers file
        </label>
        <input
          id={fileId}
          type="file"
          accept=".json,application/json"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          className="text-sm file:mr-3 file:rounded-lg file:border file:border-input file:bg-transparent file:px-2.5 file:py-1 file:text-sm"
        />
      </div>
      <PasswordField
        label="Password"
        value={password}
        onChange={setPassword}
        autoComplete="current-password"
      />
    </ConfirmDialog>
  );
}

export function SaveLoadAnswers({
  answers,
  onLoad,
}: {
  answers: Answers;
  onLoad: (answers: Answers) => void;
}) {
  return (
    <div className="flex gap-2">
      <SaveAnswers answers={answers} />
      <LoadAnswers onLoad={onLoad} />
    </div>
  );
}

import { type ChangeEvent, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useRefreshPrizes } from "@/hooks/useRefreshPrizes";
import { $api } from "@/lib/apiClient";

// The server accepts 1 MB requests, and encoding can make the file larger.
const MAX_FILE_BYTES = 500_000;

export function UploadPrizes() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const refreshPrizes = useRefreshPrizes();
  const importPrizes = $api.useMutation("post", "/admin/prizes/import", {
    meta: { showsOwnError: true },
    onSuccess: refreshPrizes,
  });

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;

    importPrizes.reset();
    setFileError(null);
    if (file.size > MAX_FILE_BYTES) {
      setFileError("This file is too large. Upload a .csv file under 500 KB.");
    } else {
      importPrizes.mutate({ body: { csv: await file.text() } });
    }
    // Let the same file be chosen again after it is corrected.
    input.value = "";
  }

  const result = importPrizes.data;
  const uploadError = importPrizes.isError
    ? importPrizes.error.message || "Could not upload the file. Try again."
    : null;
  const error = fileError ?? uploadError;

  return (
    <div className="flex max-w-md flex-col items-start gap-2 text-sm">
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        aria-label="Prize spreadsheet"
        className="hidden"
        onChange={(event) => void handleFile(event)}
      />
      <Button
        variant="outline"
        disabled={importPrizes.isPending}
        onClick={() => inputRef.current?.click()}
      >
        {importPrizes.isPending ? "Uploading…" : "Upload .csv"}
      </Button>
      <p className="text-muted-foreground">
        Use the columns “Prize name” and “Prize amount”. Existing prizes are not changed.
      </p>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {result && (
        <div role="status" className="flex flex-col gap-2">
          <p>
            Added {result.added} {result.added === 1 ? "prize" : "prizes"}.
          </p>
          {result.existing.length > 0 && (
            <p>Already existed, not changed: {result.existing.join(", ")}</p>
          )}
          {result.errors.length > 0 && (
            <ul className="text-destructive">
              {result.errors.map(({ row, message }) => (
                <li key={row}>
                  Row {row}: {message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

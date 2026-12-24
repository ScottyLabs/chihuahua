import { useState } from "react";

import { Button } from "@/components/ui/button";
import { env } from "@/env.ts";
import { buildDocumentsZip, documentsFor, type TemplateId } from "@/lib/documents/winnerDocuments";

import type { Answers } from "./answers";

async function loadTemplate(id: TemplateId) {
  const response = await fetch(`${env.VITE_SERVER_URL}/templates/${id}`);
  if (!response.ok) throw new Error(`Could not load the ${id} template.`);
  return response.arrayBuffer();
}

function zipName(answers: Answers) {
  const name = `${answers.firstName}-${answers.lastName}`
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "")
    .replace(/^-+|-+$/g, "");
  return `prize-documents${name ? `-${name}` : ""}.zip`;
}

/**
 * Fills the winner's documents in this browser and downloads them as one ZIP file. Only the blank
 * templates are fetched from the server; the answers and the finished PDFs stay on this device.
 */
export function DownloadDocuments({ answers }: { answers: Answers }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const documents = documentsFor(answers);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      // The form does not know the winner's prizes until personal invite links exist.
      const zip = await buildDocumentsZip(answers, [], loadTemplate);
      const url = URL.createObjectURL(new Blob([new Uint8Array(zip)], { type: "application/zip" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = zipName(answers);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setError(
        "Your documents could not be created. Check your internet connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">Your download will include:</p>
      <ul className="list-disc pl-6 text-sm">
        {documents.map(({ template, title }) => (
          <li key={template}>{title}</li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        Check every document before you send it. The organizers fill in the prize amounts.
      </p>
      <div>
        <Button type="button" disabled={busy} onClick={() => void download()}>
          {busy ? "Preparing documents…" : "Download documents"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

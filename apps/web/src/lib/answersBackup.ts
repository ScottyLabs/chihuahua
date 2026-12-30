// Saving the winner's answers to a file, and loading them back, entirely in the browser.
//
// The answers include Social Security and passport numbers, so the file is encrypted with a
// password that only the winner knows (FLOW.md, step 4). The key is derived from the password with
// PBKDF2, and the answers are encrypted with AES-GCM, which also detects a wrong password or a
// changed file. Nothing here is sent to the server, and a forgotten password cannot be recovered.

import { type Answers, emptyAnswers } from "@/components/winnerForm/answers";

const FORMAT = "chihuahua-answers";
const VERSION = 1;
// OWASP's recommendation for PBKDF2 with SHA-256.
const ITERATIONS = 600_000;
// Files from elsewhere could ask for any number. Refuse ones that are too weak or that would
// freeze the page.
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 10_000_000;

export const MIN_PASSWORD_LENGTH = 8;

interface BackupFile {
  format: typeof FORMAT;
  version: number;
  kdf: { name: "PBKDF2"; hash: "SHA-256"; iterations: number; salt: string };
  cipher: { name: "AES-GCM"; iv: string };
  data: string;
}

/** Why a file could not be loaded, worded for the winner. */
export class BackupError extends Error {}

function toBase64(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Encrypt the answers into the text of a backup file. */
export async function saveAnswers(answers: Answers, password: string, iterations = ITERATIONS) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, iterations);
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(answers)),
  );
  const file: BackupFile = {
    format: FORMAT,
    version: VERSION,
    kdf: { name: "PBKDF2", hash: "SHA-256", iterations, salt: toBase64(salt) },
    cipher: { name: "AES-GCM", iv: toBase64(iv) },
    data: toBase64(new Uint8Array(data)),
  };
  return JSON.stringify(file);
}

interface ReadFile {
  iterations: number;
  salt: Uint8Array<ArrayBuffer>;
  iv: Uint8Array<ArrayBuffer>;
  data: Uint8Array<ArrayBuffer>;
}

function readFile(text: string): ReadFile {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    file = undefined;
  }
  const candidate = file as Partial<BackupFile> | undefined;
  const iterations = candidate?.kdf?.iterations;
  if (
    candidate?.format !== FORMAT ||
    typeof candidate.data !== "string" ||
    typeof candidate.kdf?.salt !== "string" ||
    typeof candidate.cipher?.iv !== "string" ||
    typeof iterations !== "number"
  ) {
    throw new BackupError("This is not a saved answers file.");
  }
  if (candidate.version !== VERSION) {
    throw new BackupError("This answers file was saved by a different version of the app.");
  }
  if (!Number.isInteger(iterations) || iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
    throw new BackupError("This answers file is damaged.");
  }
  try {
    return {
      iterations,
      salt: fromBase64(candidate.kdf.salt),
      iv: fromBase64(candidate.cipher.iv),
      data: fromBase64(candidate.data),
    };
  } catch {
    throw new BackupError("This answers file is damaged.");
  }
}

/**
 * Keep only answers the form knows, of the right type, so an old or edited file cannot put
 * anything unexpected into the form. Missing answers start empty.
 */
function cleanAnswers(saved: unknown): Answers {
  const answers = emptyAnswers();
  if (typeof saved !== "object" || saved === null) return answers;
  const values = saved as Record<string, unknown>;
  const target = answers as unknown as Record<string, unknown>;

  for (const key of Object.keys(answers) as (keyof Answers)[]) {
    const value = values[key];
    const blank = answers[key];
    if (key === "signature") {
      answers.signature = cleanSignature(value);
    } else if (typeof blank === "string" && typeof value === "string") {
      if (YES_NO_FIELDS.has(key) && !["", "yes", "no"].includes(value)) continue;
      target[key] = value;
    } else if (typeof blank === "boolean" && typeof value === "boolean") {
      target[key] = value;
    }
  }
  upgradeTaxNumbers(answers, values);
  return answers;
}

const TAX_NUMBER_CHECKBOXES = [
  ["hasSsn", "ssn"],
  ["hasItin", "itin"],
  ["hasFtin", "ftin"],
] as const;

/**
 * Files saved before the tax page had checkboxes have "N/A" for numbers the winner does not have.
 * Check the box for each number they gave, and drop the "N/A".
 */
function upgradeTaxNumbers(answers: Answers, saved: Record<string, unknown>) {
  for (const [has, field] of TAX_NUMBER_CHECKBOXES) {
    if (has in saved) continue;
    const value = answers[field].trim();
    if (/^n\/?a$/i.test(value)) answers[field] = "";
    // Only a winner who saw the tax page answered every tax number there.
    else if (value && field !== "ssn") answers[has] = true;
  }
  // An SSN alone may come from the first page, where US citizens give it.
  if (!("hasSsn" in saved) && answers.ssn.trim() && answers.usCitizen === "no") {
    answers.hasSsn = true;
  }
}

const YES_NO_FIELDS = new Set<keyof Answers>([
  "employedByCmu",
  "currentlyEmployed",
  "usCitizen",
  "taxResidencyEnded",
  "employerForeignGovernment",
  "familyForeignOfficial",
]);

function cleanSignature(value: unknown): Answers["signature"] {
  if (typeof value !== "object" || value === null) return null;
  const signature = value as Record<string, unknown>;
  if (signature.kind === "typed" && typeof signature.text === "string") {
    return { kind: "typed", text: signature.text };
  }
  if (
    signature.kind === "drawn" &&
    typeof signature.image === "string" &&
    signature.image.startsWith("data:image/png;base64,")
  ) {
    return { kind: "drawn", image: signature.image };
  }
  return null;
}

/** Decrypt a backup file. Throws a BackupError with a message for the winner. */
export async function loadAnswers(text: string, password: string): Promise<Answers> {
  const file = readFile(text);
  const key = await deriveKey(password, file.salt, file.iterations);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: file.iv }, key, file.data);
  } catch {
    // AES-GCM cannot tell a wrong password from a changed file.
    throw new BackupError("The password is wrong, or the file has been changed.");
  }
  try {
    return cleanAnswers(JSON.parse(new TextDecoder().decode(plain)));
  } catch {
    throw new BackupError("This answers file is damaged.");
  }
}

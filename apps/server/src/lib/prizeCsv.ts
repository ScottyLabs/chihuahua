import { parse } from "csv-parse/sync";

import { HttpError } from "../middlewares/errorHandler.ts";

const NAME_HEADER = "prize name";
const AMOUNT_HEADER = "prize amount";
const MAX_NAME_LENGTH = 200;
const MAX_ROWS = 1000;
// The largest value that fits in the database column.
const MAX_AMOUNT_CENTS = 2_147_483_647;

export interface NewPrize {
  name: string;
  amountCents: number;
}

export interface PrizeRowError {
  /** Line number in the uploaded file. */
  row: number;
  message: string;
}

/**
 * Check a prize typed by an organizer. Returns a message when it is not valid.
 */
export function parsePrize(rawName: string, rawAmount: string): NewPrize | string {
  const name = rawName.trim();
  if (!name) return "Enter a prize name.";
  if (name.length > MAX_NAME_LENGTH) {
    return `Prize names can have at most ${MAX_NAME_LENGTH} characters.`;
  }

  const amountCents = parseAmountCents(rawAmount);
  return typeof amountCents === "string" ? amountCents : { name, amountCents };
}

/**
 * Convert an amount in US dollars to cents. Returns a message when it is not valid.
 */
export function parseAmountCents(rawAmount: string): number | string {
  const match = /^\$?(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(rawAmount.trim());
  if (!match) return "Enter the amount in US dollars, such as 1000 or 460.29.";

  // Build cents from the digits, because multiplying decimals can be off by a cent.
  const dollars = Number(match[1]?.replaceAll(",", ""));
  const amountCents = dollars * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return amountCents > MAX_AMOUNT_CENTS ? "That amount is too large." : amountCents;
}

/**
 * Read prizes from a CSV file. Rows that are not valid are reported without blocking the others.
 */
export function parsePrizeCsv(csv: string): { prizes: NewPrize[]; errors: PrizeRowError[] } {
  const [header, ...rows] = readRows(csv);
  const columns = header?.cells.map((cell) => cell.toLowerCase()) ?? [];
  const nameIndex = columns.indexOf(NAME_HEADER);
  const amountIndex = columns.indexOf(AMOUNT_HEADER);
  if (nameIndex === -1 || amountIndex === -1) {
    throw new HttpError(
      422,
      'The first row must have the columns "Prize name" and "Prize amount".',
    );
  }
  if (rows.length > MAX_ROWS) {
    throw new HttpError(422, `Upload at most ${MAX_ROWS} prizes at a time.`);
  }

  const prizes = new Map<string, NewPrize>();
  const errors: PrizeRowError[] = [];
  for (const { cells, row } of rows) {
    const prize = parsePrize(cells[nameIndex] ?? "", cells[amountIndex] ?? "");
    if (typeof prize === "string") {
      errors.push({ row, message: prize });
    } else if (prizes.has(prize.name)) {
      errors.push({ row, message: `"${prize.name}" is already listed earlier in this file.` });
    } else {
      prizes.set(prize.name, prize);
    }
  }
  return { prizes: [...prizes.values()], errors };
}

function readRows(csv: string): { cells: string[]; row: number }[] {
  const rows: { cells: string[]; row: number }[] = [];
  try {
    parse(csv, {
      bom: true,
      relax_column_count: true,
      skip_empty_lines: true,
      skip_records_with_empty_values: true,
      trim: true,
      on_record: (cells: string[], { lines }) => {
        rows.push({ cells, row: lines });
        return null;
      },
    });
  } catch {
    throw new HttpError(422, "Could not read this file. Check that it is a valid .csv file.");
  }
  return rows;
}

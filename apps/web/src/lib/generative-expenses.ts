import { z } from "zod";

// This is an intentionally narrow allowlist. The financial values remain
// strings so displaying them does not round or re-compute money.
const expenseRowSchema = z.strictObject({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().min(1).max(500),
  amount: z.string().regex(/^-?\d+(?:\.\d+)?$/).max(40),
  currency: z.string().regex(/^[A-Z]{3}$/),
});

export const expenseTablePropsSchema = z.strictObject({
  rows: z.array(expenseRowSchema).min(1).max(100),
  incomplete: z.boolean(),
  sourceNote: z.string().max(100).optional(),
});

const expenseTableNodeSchema = expenseTablePropsSchema.extend({
  $type: z.literal("SettleExpenseTable"),
});

export type ExpenseTableNode = z.infer<typeof expenseTableNodeSchema>;

/** Validate even locally produced nodes before they enter the generative UI renderer. */
export function parseExpenseTableNode(value: unknown): ExpenseTableNode | null {
  const parsed = expenseTableNodeSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/**
 * Convert only the documented `list_my_expenses` pipe-table result into an
 * allowlisted, non-interactive node. Never parse other tools, error states,
 * model prose, or turn partial/inconsistent rows into fabricated data.
 * Group and expense IDs are deliberately omitted from the rendered node.
 */
export function expenseTableFromToolResult(toolName: string, output: unknown): ExpenseTableNode | null {
  if (toolName !== "list_my_expenses" || typeof output !== "string" || !output) return null;
  const lines = output.split(/\r?\n/);
  const expected = "date | description | amount | currency | group_id | expense_id";
  if (lines[0]?.trim() !== expected) return null;

  const rows: z.infer<typeof expenseRowSchema>[] = [];
  let incomplete = output.length >= 2000; // The AI service limits tool previews to 2,000 characters.
  let sourceNote: string | undefined;
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    if (/^\(showing \d+ of \d+\)$/.test(line.trim())) {
      sourceNote = line.trim();
      incomplete = true;
      continue;
    }
    const cells = line.split(" | ");
    if (cells.length !== 6) { incomplete = true; continue; }
    const parsed = expenseRowSchema.safeParse({
      date: cells[0]?.trim(),
      description: cells[1]?.trim(),
      amount: cells[2]?.trim(),
      currency: cells[3]?.trim(),
    });
    if (!parsed.success) { incomplete = true; continue; }
    if (rows.length === 100) { incomplete = true; break; }
    rows.push(parsed.data);
  }
  if (!rows.length) return null;
  return parseExpenseTableNode({ $type: "SettleExpenseTable", rows, incomplete, ...(sourceNote ? { sourceNote } : {}) });
}

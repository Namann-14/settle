import assert from "node:assert/strict";
import { test } from "node:test";
import { expenseTableFromToolResult, parseExpenseTableNode } from "./generative-expenses";

const header = "date | description | amount | currency | group_id | expense_id";

test("generative expense preview only exposes validated rows and omits identifiers", () => {
  const node = expenseTableFromToolResult("list_my_expenses", `${header}\n2026-12-11 | Lunch | 123.45 | INR | group-secret | expense-secret`);
  assert.deepEqual(node, {
    $type: "SettleExpenseTable",
    rows: [{ date: "2026-12-11", description: "Lunch", amount: "123.45", currency: "INR" }],
    incomplete: false,
  });
});

test("unrelated tool outputs and unknown actions are rejected", () => {
  assert.equal(expenseTableFromToolResult("get_my_balances", `${header}\n2026-12-11 | Lunch | 1 | INR | - | id`), null);
  assert.equal(parseExpenseTableNode({ $type: "SettleExpenseTable", rows: [], incomplete: false, $action: { type: "delete" } }), null);
});

test("malformed or truncated rows are omitted and the preview is marked incomplete", () => {
  const node = expenseTableFromToolResult("list_my_expenses", `${header}\n2026-12-11 | Lunch | 1 | INR | - | id\n2026-12-12 | partial`);
  assert.equal(node?.rows.length, 1);
  assert.equal(node?.incomplete, true);
});

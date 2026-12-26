"use client";

import { renderGenerativeUI, type GenerativeUIComponent } from "@assistant-ui/generative-ui/react";
import type { z } from "zod";
import { DataTable } from "@/components/data-table";
import { expenseTableFromToolResult, expenseTablePropsSchema, parseExpenseTableNode } from "@/lib/generative-expenses";

// This renderer exposes no arbitrary HTML, URLs, controls or dispatched
// actions. Its sole component accepts data from one documented Settle tool.
const expenseLibrary = {
  SettleExpenseTable: {
    description: "A read-only preview of expense rows returned by Settle.",
    properties: expenseTablePropsSchema,
    streamProperties: false,
    render: ({ rows, incomplete, sourceNote }: z.infer<typeof expenseTablePropsSchema>) => (
      <div className="space-y-2">
        <DataTable
          caption="Expense tool result preview"
          columns={[
            { key: "date", label: "Date", sortable: true },
            { key: "description", label: "Description", sortable: true },
            { key: "amount", label: "Amount" },
            { key: "currency", label: "Currency", sortable: true },
          ]}
          rows={rows}
        />
        {incomplete && <p className="text-xs text-muted-foreground">This is a partial tool preview{sourceNote ? ` ${sourceNote}` : "."}</p>}
      </div>
    ),
  },
} satisfies { SettleExpenseTable: GenerativeUIComponent<z.infer<typeof expenseTablePropsSchema>> };

/** Mount for a successful, expanded tool result; nonmatching data renders nothing. */
export function GenerativeExpenseTable({ toolName, output }: { toolName: string; output: unknown }) {
  const node = expenseTableFromToolResult(toolName, output);
  const validated = parseExpenseTableNode(node);
  return validated ? <>{renderGenerativeUI(validated, expenseLibrary)}</> : null;
}

import { Prisma } from "@prisma/client";
import { prisma } from "../db/client.js";

export function feedbackCsvCell(value: string): string {
  // Quoting alone does not stop spreadsheet formulas, including leading whitespace/control characters.
  const safe = /^[\s\u0000-\u001f\u007f]*[=+@-]/u.test(value) || /^[\t\r\n]/u.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function exportFeedbackCsv(write: (chunk: string) => Promise<void>): Promise<number> {
  return prisma.$transaction(async (tx) => {
    await write("id,created_at,email,category,page_path,comment\r\n");
    let cursor: string | undefined;
    let count = 0;
    for (;;) {
      const rows = await tx.betaFeedback.findMany({
        ...(cursor ? { where: { id: { gt: cursor } } } : {}),
        orderBy: { id: "asc" }, take: 500,
        select: { id: true, createdAt: true, email: true, category: true, pagePath: true, comment: true },
      });
      if (!rows.length) break;
      for (const row of rows) {
        await write([row.id, row.createdAt.toISOString(), row.email, row.category, row.pagePath, row.comment].map(feedbackCsvCell).join(",") + "\r\n");
      }
      count += rows.length;
      cursor = rows[rows.length - 1]!.id;
    }
    return count;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 300_000 });
}

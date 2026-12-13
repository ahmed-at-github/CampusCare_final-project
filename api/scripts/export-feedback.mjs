import { open, link, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { prisma } from '../dist/db/client.js';
import { exportFeedbackCsv } from '../dist/services/feedbackExport.js';

const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--output')) {
  console.error('Usage: npm run feedback:export -w @cmp3/api -- [--output /private/path/feedback-log.csv]');
  process.exit(1);
}
const output = resolve(args[1] ?? 'feedback-log.csv');
const temporary = `${output}.${randomUUID()}.tmp`;
let file;
try {
  file = await open(temporary, 'wx', 0o600);
  const count = await exportFeedbackCsv(async (chunk) => { await file.writeFile(chunk, 'utf8'); });
  await file.sync();
  await file.close();
  file = undefined;
  // Publish a complete file atomically, without replacing an existing export or following a symlink.
  await link(temporary, output);
  console.log(`Exported ${count} feedback records to ${output} (owner-only access).`);
} catch (error) {
  console.error(error?.code === 'EEXIST' ? 'Export already exists. Choose a new output path or move the existing file.' : 'Feedback export failed. Check the database connection, migration, and output directory.');
  process.exitCode = 1;
} finally {
  if (file) await file.close().catch(() => undefined);
  await unlink(temporary).catch(() => undefined);
  await prisma.$disconnect();
}

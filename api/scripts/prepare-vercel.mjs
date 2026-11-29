import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const dist = resolve(dirname(fileURLToPath(import.meta.url)), "../dist");

// Vercel places the contents of dist at the function root.
writeFileSync(join(dist, "package.json"), '{"type":"module"}\n');

// Keep Prisma's runtime and generated client reachable from that root.
for (const name of ["@prisma/client", ".prisma/client"]) {
  const source = dirname(require.resolve(`${name}/package.json`));
  const destination = join(dist, "node_modules", name);
  mkdirSync(dirname(destination), { recursive: true });
  cpSync(source, destination, { recursive: true });
}

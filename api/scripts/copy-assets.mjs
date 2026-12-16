import { cpSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../src/assets", import.meta.url));
const destination = fileURLToPath(new URL("../dist/assets", import.meta.url));
mkdirSync(destination, { recursive: true });
cpSync(source, destination, { recursive: true });

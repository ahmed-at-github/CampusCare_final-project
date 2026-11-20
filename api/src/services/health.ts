import { isDatabaseReady as checkDatabase } from "../db/health.js";

export const isDatabaseReady = checkDatabase;

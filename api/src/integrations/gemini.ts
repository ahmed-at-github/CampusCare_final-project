import { GoogleGenAI } from "@google/genai";
import { config } from "../config.js";

export const GEMINI_REQUEST_TIMEOUT_MS = 30_000;

const client = config.GEMINI_API_KEY ? new GoogleGenAI({
  apiKey: config.GEMINI_API_KEY,
  httpOptions: { timeout: GEMINI_REQUEST_TIMEOUT_MS, retryOptions: { attempts: 1 } },
}) : null;

export type GeminiSuggestion = { text: string; model: string; totalTokenCount: number | null };
export type GeminiInput = { systemInstruction: string; complaintBody: string; signal: AbortSignal };
export type GeminiAttempt = { model: string; attemptCount: number };

export function geminiErrorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const value = error as { status?: unknown; code?: unknown; response?: { status?: unknown } };
  const candidate = value.status ?? value.response?.status ?? value.code;
  const status = typeof candidate === "number" ? candidate : Number(candidate);
  return Number.isInteger(status) && status >= 100 && status <= 599 ? status : undefined;
}

const delay = (ms: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
  const abort = () => { clearTimeout(timer); reject(new DOMException("Request aborted", "AbortError")); };
  const timer = setTimeout(() => {
    signal.removeEventListener("abort", abort);
    resolve();
  }, ms);
  if (signal.aborted) abort();
  else signal.addEventListener("abort", abort, { once: true });
});

export async function generateSuggestion(input: GeminiInput, onAttempt?: (metadata: GeminiAttempt) => void): Promise<GeminiSuggestion> {
  onAttempt?.({ model: config.GEMINI_MODEL, attemptCount: 0 });
  if (!client) throw new Error("Gemini is not configured");
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    input.signal.throwIfAborted();
    onAttempt?.({ model: config.GEMINI_MODEL, attemptCount: attempt + 1 });
    try {
      const response = await client.models.generateContent({
        model: config.GEMINI_MODEL,
        contents: input.complaintBody,
        config: {
          systemInstruction: input.systemInstruction,
          responseMimeType: "application/json",
          responseJsonSchema: {
            type: "object",
            properties: { suggestion: { type: ["string", "null"] }, items: { type: "array", items: { type: "string" } } },
            required: ["suggestion", "items"],
            additionalProperties: false,
          },
          maxOutputTokens: 900,
          temperature: 0.2,
          abortSignal: input.signal,
          httpOptions: { retryOptions: { attempts: 1 } },
        },
      });
      return { text: response.text ?? "", model: config.GEMINI_MODEL, totalTokenCount: response.usageMetadata?.totalTokenCount ?? null };
    } catch (error) {
      lastError = error;
      const status = geminiErrorStatus(error);
      if (attempt >= 2 || (status !== 408 && status !== 429 && (!status || status < 500)) || input.signal.aborted) throw error;
      await delay((1_000 * (2 ** attempt)) + Math.floor(Math.random() * 250), input.signal);
    }
  }
  throw lastError;
}

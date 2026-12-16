import { z } from "zod";
import { config } from "../config.js";
import { routingSuggestionResponseSchema, type RoutingSuggestionResponse } from "@cmp3/shared";

const modelResponseSchema = z.object({
  is_grievance: z.boolean(),
  grievance_score: routingSuggestionResponseSchema.shape.grievanceScore.unwrap(),
  categories: routingSuggestionResponseSchema.shape.categories,
  ranked_categories: z.array(z.object({
    label: routingSuggestionResponseSchema.shape.categories.element,
    score: routingSuggestionResponseSchema.shape.rankedCategories.element.shape.score,
  })).max(6),
});
const MAX_RESPONSE_BYTES = 32_768;
const unavailable: RoutingSuggestionResponse = { available: false, isGrievance: null, grievanceScore: null, categories: [], rankedCategories: [] };

async function readBoundedResponse(response: Response): Promise<string | null> {
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(output);
}

export async function requestRoutingPrediction(text: string): Promise<RoutingSuggestionResponse> {
  if (!config.ROUTING_MODEL_API_URL) return unavailable;
  try {
    const response = await fetch(new URL("/api/predict", config.ROUTING_MODEL_API_URL), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(config.ROUTING_MODEL_API_TOKEN ? { Authorization: `Bearer ${config.ROUTING_MODEL_API_TOKEN}` } : {}),
      },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(7_000),
      redirect: "error",
    });
    if (!response.ok || Number(response.headers.get("content-length") ?? 0) > MAX_RESPONSE_BYTES) {
      return unavailable;
    }
    const payload = await readBoundedResponse(response);
    if (payload === null) return unavailable;
    const parsed = modelResponseSchema.safeParse(JSON.parse(payload));
    if (!parsed.success) return unavailable;
    const { is_grievance, grievance_score, categories, ranked_categories } = parsed.data;
    const rankedLabels = ranked_categories.map((entry) => entry.label);
    if ((!is_grievance && (categories.length > 0 || ranked_categories.length > 0))
      || new Set(categories).size !== categories.length
      || new Set(rankedLabels).size !== rankedLabels.length
      || categories.some((category) => !rankedLabels.includes(category))) {
      return unavailable;
    }
    return routingSuggestionResponseSchema.parse({
      available: true,
      isGrievance: is_grievance,
      grievanceScore: grievance_score,
      categories,
      rankedCategories: ranked_categories,
    });
  } catch {
    return unavailable;
  }
}

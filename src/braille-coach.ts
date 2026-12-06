import { z } from "zod";
import { AIError } from "./services/ai/errors.js";
import { generateJSON } from "./services/ai/index.js";

const hintSchema = z.object({
  hint: z.string().min(10).max(220),
  practiceTip: z.string().min(10).max(220),
});

export async function createBrailleHint(input: {
  letter: string;
  brailleMask: number;
  lastMask: number | null;
  language: "en" | "tr";
}) {
  const dots = Array.from({ length: 6 }, (_, index) => index + 1)
    .filter((dot) => input.brailleMask & (1 << (dot - 1)))
    .join(", ");

  try {
    const response = await generateJSON({
      prompt: `Braille letter ${input.letter} has raised dots ${dots}. Last submitted six-bit mask: ${input.lastMask ?? "none"}. Give one concise spoken hint and a tactile practice tip. Never change the correct dots. Write both fields in ${input.language === "tr" ? "Turkish" : "English"}.`,
      systemPrompt: "You are a precise Braille coach. Use plain language for screen readers. One short sentence per field. Keep the Braille letter and dot numbers accurate.",
      schema: hintSchema,
      maxTokens: 4096,
      reasoningEffort: "low",
      temperature: 0.3,
    });
    return { ...response.data, model: response.model, usage: response.usage };
  } catch (error) {
    if (!(error instanceof AIError) || error.code !== "EMPTY") throw error;
    console.error("[AI_HINT_EMPTY] Muse returned empty content; using a Braille-dot fallback.");
    return input.language === "tr"
      ? {
          hint: `${input.letter} harfi için ${dots} numaralı kabartı noktalarını hisset.`,
          practiceTip: "Noktaları yukarıdan aşağıya sırayla bul, sonra birlikte bas.",
          model: "Built-in fallback",
        }
      : {
          hint: `For ${input.letter}, feel the raised dots ${dots}.`,
          practiceTip: `Trace dots ${dots} from top to bottom, then press them together.`,
          model: "Built-in fallback",
        };
  }
}

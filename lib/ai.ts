import "server-only";

export const GEMINI_EMAIL_MODELS = [
  "gemini-4-hydrogen",
  "gemini-4-helium",
  "gemini-3.8-flash",
] as const;

export type AIProvider = "gemini" | "anthropic" | "openai" | "openrouter";

export type AIResult = {
  text: string;
  provider: AIProvider;
  modelUsed: string;
};

function getGeminiKey(): string {
  return (
    process.env.GEMINI_API_K1 ||
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    ""
  ).trim();
}

export function getConfiguredAIProviders(): AIProvider[] {
  const list: AIProvider[] = [];
  if (getGeminiKey()) list.push("gemini");
  if (process.env.ANTHROPIC_API_KEY?.trim()) list.push("anthropic");
  if (process.env.OPENAI_API_KEY?.trim()) list.push("openai");
  if (process.env.OPENROUTER_API_KEY?.trim()) list.push("openrouter");
  return list;
}

async function callGeminiModel(
  apiKey: string,
  model: string,
  prompt: string,
  options: { systemInstruction?: string; maxTokens?: number; pdfBase64?: string; jsonMode?: boolean },
): Promise<string> {
  const parts: Array<Record<string, unknown>> = [];
  if (options.pdfBase64) {
    parts.push({ inline_data: { mime_type: "application/pdf", data: options.pdfBase64 } });
  }
  parts.push({ text: prompt });

  const body: Record<string, unknown> = {
    contents: [{ role: "user", parts }],
    generationConfig: {
      maxOutputTokens: options.maxTokens ?? 1024,
      ...(options.jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  };
  if (options.systemInstruction) {
    body.systemInstruction = { parts: [{ text: options.systemInstruction }] };
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25000),
    },
  );
  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(data.error?.message || `Gemini ${model} returned HTTP ${response.status}`);
  }
  const text = (data.candidates?.[0]?.content?.parts || [])
    .filter((p) => !p.thought)
    .map((p) => p.text || "")
    .join("")
    .trim();
  if (!text) throw new Error(`Gemini ${model} returned an empty response.`);
  return text;
}

async function callAnthropic(
  apiKey: string,
  prompt: string,
  options: { systemInstruction?: string; maxTokens?: number; pdfBase64?: string },
): Promise<AIResult> {
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5";
  const content: unknown[] = options.pdfBase64
    ? [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: options.pdfBase64 } },
        { type: "text", text: prompt },
      ]
    : [{ type: "text", text: prompt }];

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: options.maxTokens ?? 1200,
      ...(options.systemInstruction ? { system: options.systemInstruction } : {}),
      messages: [{ role: "user", content }],
    }),
    signal: AbortSignal.timeout(30000),
  });
  const data = (await response.json()) as {
    content?: Array<{ type: string; text?: string }>;
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(data.error?.message || `Anthropic returned HTTP ${response.status}`);
  }
  const text = (data.content || [])
    .filter((item) => item.type === "text")
    .map((item) => item.text || "")
    .join("\n")
    .trim();
  if (!text) throw new Error("Anthropic returned an empty response.");
  return { text, provider: "anthropic", modelUsed: model };
}

async function callOpenAICompatible(
  provider: "openai" | "openrouter",
  apiKey: string,
  prompt: string,
  options: { systemInstruction?: string; maxTokens?: number },
): Promise<AIResult> {
  const baseUrl =
    provider === "openrouter"
      ? "https://openrouter.ai/api/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions";
  const model =
    provider === "openrouter"
      ? process.env.OPENROUTER_MODEL || "google/gemini-2.5-flash"
      : process.env.OPENAI_MODEL || "gpt-4o-mini";

  const messages = [
    ...(options.systemInstruction ? [{ role: "system", content: options.systemInstruction }] : []),
    { role: "user", content: prompt },
  ];

  const response = await fetch(baseUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: options.maxTokens ?? 1200,
    }),
    signal: AbortSignal.timeout(25000),
  });
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(data.error?.message || `${provider} returned HTTP ${response.status}`);
  }
  const text = data.choices?.[0]?.message?.content?.trim() || "";
  if (!text) throw new Error(`${provider} returned an empty response.`);
  return { text, provider, modelUsed: model };
}

export async function generateWithGeminiFallback(
  prompt: string,
  options: {
    systemInstruction?: string;
    maxTokens?: number;
    pdfBase64?: string;
    jsonMode?: boolean;
    models?: readonly string[];
  } = {},
): Promise<AIResult> {
  const geminiKey = getGeminiKey();
  const errors: string[] = [];

  if (geminiKey) {
    const sequence = options.models?.length ? options.models : GEMINI_EMAIL_MODELS;
    for (const model of sequence) {
      try {
        const text = await callGeminiModel(geminiKey, model, prompt, options);
        return { text, provider: "gemini", modelUsed: model };
      } catch (error) {
        errors.push(`${model}: ${error instanceof Error ? error.message : "failed"}`);
      }
    }
  } else {
    errors.push("GEMINI_API_K1 is not set.");
  }

  // Optional secondary provider fallbacks if configured
  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    try {
      return await callAnthropic(process.env.ANTHROPIC_API_KEY.trim(), prompt, options);
    } catch (error) {
      errors.push(`anthropic: ${error instanceof Error ? error.message : "failed"}`);
    }
  }
  if (!options.pdfBase64 && process.env.OPENAI_API_KEY?.trim()) {
    try {
      return await callOpenAICompatible("openai", process.env.OPENAI_API_KEY.trim(), prompt, options);
    } catch (error) {
      errors.push(`openai: ${error instanceof Error ? error.message : "failed"}`);
    }
  }
  if (!options.pdfBase64 && process.env.OPENROUTER_API_KEY?.trim()) {
    try {
      return await callOpenAICompatible("openrouter", process.env.OPENROUTER_API_KEY.trim(), prompt, options);
    } catch (error) {
      errors.push(`openrouter: ${error instanceof Error ? error.message : "failed"}`);
    }
  }

  throw new Error(`All configured AI models failed (${errors.join(" | ")})`);
}

export function extractJsonObject<T = Record<string, unknown>>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const match = candidate.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("AI response did not contain valid JSON.");
  return JSON.parse(match[0]) as T;
}

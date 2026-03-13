import { NextRequest, NextResponse } from "next/server";
import { buildSummaryText, runRuleBasedChecks } from "@/lib/ai";
import { DraftPayload } from "@/types/domain";

type AiConfig = {
  apiKey: string;
  model: string;
  baseUrl: string;
};

function isGeminiRequest(config: AiConfig) {
  return (
    config.apiKey.startsWith("AIza") ||
    /^gemini/i.test(config.model) ||
    /generativelanguage\.googleapis\.com/i.test(config.baseUrl)
  );
}

function resolveGeminiBaseUrl(baseUrl: string) {
  if (/generativelanguage\.googleapis\.com/i.test(baseUrl)) {
    const cleaned = baseUrl.replace(/\/$/, "");
    return /\/v1(beta)?$/i.test(cleaned) ? cleaned : `${cleaned}/v1beta`;
  }
  return "https://generativelanguage.googleapis.com/v1beta";
}

function buildPrompt(payload: DraftPayload, mergedObservations: DraftPayload["observationDrafts"]) {
  return [
    "You are a marine SIRE2.0 readiness assistant.",
    "Create a concise operational summary for onboard preparation.",
    "",
    "Output format:",
    "1) Executive Summary (3-5 lines)",
    "2) Priority Findings (bullet list)",
    "3) Recommended Actions Before Inspection (bullet list)",
    "",
    "Vessel:",
    JSON.stringify(payload.vessel, null, 2),
    "",
    "Section Data:",
    JSON.stringify(payload.sectionData, null, 2),
    "",
    "Observations:",
    JSON.stringify(mergedObservations, null, 2),
  ].join("\n");
}

async function callOpenAiCompatible(config: AiConfig, prompt: string) {
  const base = config.baseUrl.replace(/\/$/, "");
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "You are an expert SIRE2.0 tanker readiness assistant. Keep output concise and actionable.",
        },
        { role: "user", content: prompt },
      ],
    }),
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result?.error?.message ?? "OpenAI-compatible request failed.");
  }

  const text = result?.choices?.[0]?.message?.content;
  if (!text || typeof text !== "string") {
    throw new Error("OpenAI-compatible response did not contain summary text.");
  }

  return text;
}

async function callGemini(config: AiConfig, prompt: string) {
  const base = resolveGeminiBaseUrl(config.baseUrl);
  const candidates = [config.model];
  if (!/latest$/i.test(config.model)) {
    candidates.push(`${config.model}-latest`);
  }
  if (/^gemini-1\.5-flash/i.test(config.model)) {
    candidates.push("gemini-1.5-flash-8b", "gemini-2.0-flash");
  }

  let lastError = "Gemini request failed.";

  for (const model of candidates) {
    const endpoint = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2 },
      }),
    });

    const result = await response.json();
    if (!response.ok) {
      const message = result?.error?.message ?? "Gemini request failed.";
      lastError = message;

      const shouldRetryModel = /not found|not supported for generateContent/i.test(message);
      if (shouldRetryModel) {
        continue;
      }

      throw new Error(message);
    }

    const parts = result?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts)
      ? parts.map((part: { text?: string }) => part.text ?? "").join("\n").trim()
      : "";

    if (text) {
      return text;
    }
  }

  throw new Error(lastError);
}

async function generateExternalSummary(config: AiConfig, payload: DraftPayload, merged: DraftPayload["observationDrafts"]) {
  const prompt = buildPrompt(payload, merged);
  const isGemini = isGeminiRequest(config);

  if (isGemini) {
    return callGemini(config, prompt);
  }

  return callOpenAiCompatible(config, prompt);
}

export async function POST(req: NextRequest) {
  try {
    const payload = (await req.json()) as DraftPayload;
    const auto = runRuleBasedChecks(payload.vessel, payload.sectionData);
    const merged = [...payload.observationDrafts, ...auto];
    const apiKey = req.headers.get("x-ai-api-key")?.trim() ?? "";
    const model = req.headers.get("x-ai-model")?.trim() || "gpt-4.1-mini";
    const baseUrl = req.headers.get("x-ai-base-url")?.trim() || "https://api.openai.com/v1";

    const summary = apiKey
      ? await generateExternalSummary({ apiKey, model, baseUrl }, payload, merged)
      : buildSummaryText({ vessel: payload.vessel, observations: merged });

    return NextResponse.json({ summary, observations: merged });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

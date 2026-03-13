import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase-server";
import pdfParse from "pdf-parse";
import { ObservationDraft } from "@/types/domain";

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

function extractJsonArray(content: string): Array<{ severity?: string; text?: string }> {
  const cleaned = content.trim();
  const match = cleaned.match(/\[[\s\S]*\]/);
  const jsonText = match ? match[0] : cleaned;
  const parsed = JSON.parse(jsonText);
  if (!Array.isArray(parsed)) {
    throw new Error("AI response is not an array.");
  }
  return parsed;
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
          content: "You are a marine SIRE2.0 checker. Return concise JSON only.",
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
    throw new Error("OpenAI-compatible response did not contain text.");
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

async function analyzeHvpqText(text: string, headers: Headers): Promise<ObservationDraft[]> {
  const apiKey = headers.get("x-ai-api-key")?.trim() ?? "";
  const model = headers.get("x-ai-model")?.trim() || "gpt-4.1-mini";
  const baseUrl = headers.get("x-ai-base-url")?.trim() || "https://api.openai.com/v1";

  if (!apiKey) {
    return [
      {
        module: "hvpq",
        severity: "low",
        text: "HVPQ uploaded, but AI analysis was skipped because API key is not configured.",
      },
    ];
  }

  const prompt = [
    "From the HVPQ text below, find up to 5 likely inconsistencies or risk points for SIRE2.0 readiness.",
    "Return JSON array only, each item format:",
    '{"severity":"low|medium|high","text":"..."}',
    "Do not include markdown.",
    "",
    "HVPQ text:",
    text,
  ].join("\n");

  const config: AiConfig = { apiKey, model, baseUrl };
  const useGemini = isGeminiRequest(config);
  const raw = useGemini
    ? await callGemini(config, prompt)
    : await callOpenAiCompatible(config, prompt);

  const parsed = extractJsonArray(raw).slice(0, 5);
  const observations = parsed
    .map((item) => {
      const severity = item.severity?.toLowerCase();
      const validSeverity =
        severity === "high" || severity === "medium" || severity === "low"
          ? severity
          : "medium";
      const text = (item.text ?? "").trim();
      if (!text) return null;
      return {
        module: "hvpq",
        severity: validSeverity,
        text,
      } as ObservationDraft;
    })
    .filter((item): item is ObservationDraft => item !== null);

  if (!observations.length) {
    return [
      {
        module: "hvpq",
        severity: "low",
        text: "HVPQ uploaded but AI returned no actionable findings.",
      },
    ];
  }

  return observations;
}

export async function POST(req: NextRequest) {
  try {
    const supabaseServer = getSupabaseServer();
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const bucket = (formData.get("bucket") as string) || "sire-files";
    const folder = (formData.get("folder") as string) || "uploads";

    if (!files.length) {
      return NextResponse.json({ error: "No files attached." }, { status: 400 });
    }

    const uploaded: Array<{ name: string; path: string }> = [];
    const failed: Array<{ name: string; error: string }> = [];

    for (const file of files) {
      const ext = file.name.includes(".") ? file.name.split(".").pop() : "bin";
      const path = `${folder}/${randomUUID()}.${ext}`;
      const arrayBuffer = await file.arrayBuffer();

      const { error } = await supabaseServer.storage
        .from(bucket)
        .upload(path, arrayBuffer, { contentType: file.type, upsert: false });

      if (error) {
        failed.push({ name: file.name, error: error.message });
      } else {
        uploaded.push({ name: file.name, path });
      }
    }

    let analysisObservations: ObservationDraft[] = [];
    if (folder === "hvpq" && uploaded.length) {
      try {
        const first = uploaded[0];
        const { data: fileData, error: downloadError } = await supabaseServer.storage
          .from(bucket)
          .download(first.path);

        if (downloadError || !fileData) {
          analysisObservations = [
            {
              module: "hvpq",
              severity: "low",
              text: "HVPQ uploaded, but failed to download file for AI analysis.",
            },
          ];
        } else {
          const buffer = Buffer.from(await fileData.arrayBuffer());
          const parsed = await pdfParse(buffer);
          const text = (parsed.text ?? "").replace(/\s+/g, " ").trim().slice(0, 12000);

          analysisObservations = text
            ? await analyzeHvpqText(text, req.headers)
            : [
                {
                  module: "hvpq",
                  severity: "low",
                  text: "HVPQ uploaded, but no readable text was found in PDF.",
                },
              ];
        }
      } catch (analysisError) {
        const message =
          analysisError instanceof Error ? analysisError.message : "AI analysis failed.";
        analysisObservations = [
          {
            module: "hvpq",
            severity: "low",
            text: `HVPQ uploaded, but AI analysis failed: ${message}`,
          },
        ];
      }
    }

    if (!uploaded.length) {
      return NextResponse.json(
        {
          error: "Upload failed for all files.",
          failed,
          total: 0,
          analysisObservations,
        },
        { status: 500 },
      );
    }

    const status = failed.length ? 207 : 200;
    return NextResponse.json(
      { uploaded, failed, total: uploaded.length, analysisObservations },
      { status },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

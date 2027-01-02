import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { parseCountryList } from "@/lib/countries";
import type { EmailSource, Professor } from "@/lib/data";
import { spendQuota } from "@/lib/subscriptions";

export const runtime = "nodejs";
export const maxDuration = 180;

const execFileAsync = promisify(execFile);

function resolvePythonBin(): string {
  if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN;
  const winVenv = path.join(process.cwd(), ".venv", "Scripts", "python.exe");
  if (existsSync(winVenv)) return winVenv;
  const unixVenv = path.join(process.cwd(), ".venv", "bin", "python");
  if (existsSync(unixVenv)) return unixVenv;
  return "python";
}

function resolveRemotePipelineUrl(): string | null {
  const explicitUrl = process.env.SCHOLAR_PIPELINE_URL?.trim();
  if (explicitUrl) {
    try {
      const parsed = new URL(explicitUrl);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch {
      console.error("Invalid SCHOLAR_PIPELINE_URL:", explicitUrl);
      return null;
    }
  }
  if (process.env.VERCEL === "1" && process.env.VERCEL_URL) {
    const rawHost = process.env.VERCEL_URL.trim();
    const base = rawHost.startsWith("http://") || rawHost.startsWith("https://")
      ? rawHost
      : `https://${rawHost}`;
    return `${base.replace(/\/+$/, "")}/api/scholar_pipeline`;
  }
  return null;
}

type RawCandidate = {
  id?: string;
  name?: string;
  institution?: string;
  country?: string;
  topics?: string[];
  paper?: string;
  url?: string;
  source?: string;
  h_index?: number;
  verified_domain?: string;
  homepage?: string;
  email?: string | null;
  email_source?: EmailSource;
  match_score?: number;
  matched_tags?: string[];
  priority?: "High" | "Medium" | "Low";
};

type PipelinePayload = {
  error?: string;
  userProfile?: {
    id: string;
    name: string;
    affiliation: string;
    h_index: number;
    interests: string[];
    verified_domain: string;
    homepage: string;
    scholar_url: string;
    recent_paper: string;
  };
  candidates?: RawCandidate[];
  discoveryMode?: string;
  warnings?: string[];
};

function formatScholarResponse(payload: PipelinePayload) {
  const professors: Professor[] = (payload.candidates || []).map((c) => ({
    id: String(c.id || c.name || crypto.randomUUID()),
    name: String(c.name || "Researcher"),
    institution: String(c.institution || "Institution not listed"),
    country: String(c.country || "Unknown"),
    topics: Array.isArray(c.topics) ? c.topics : [],
    paper: String(c.paper || "Recent publication"),
    url: String(c.url || ""),
    source: c.source === "scholar" ? "scholar" : "openalex",
    accepting: "Unknown",
    hIndex: typeof c.h_index === "number" ? c.h_index : undefined,
    verifiedDomain: c.verified_domain || undefined,
    email: c.email ?? null,
    emailSource: c.email_source ?? null,
    homepage: c.homepage || undefined,
    matchScore: typeof c.match_score === "number" ? c.match_score : undefined,
    matchedTags: Array.isArray(c.matched_tags) ? c.matched_tags : undefined,
    priority: c.priority,
  }));

  return NextResponse.json({
    userProfile: payload.userProfile,
    professors,
    discoveryMode: payload.discoveryMode || "openalex_fallback",
    warnings: payload.warnings || [],
    fetchedAt: new Date().toISOString(),
  });
}

type PipelineParams = {
  scholarUrl: string;
  mode: "profile" | "match";
  sortMode: "highest" | "peer";
  limit: number;
  country: string;
};

async function runRemotePipeline(remoteUrl: string, params: PipelineParams) {
  const internalSecret = process.env.INTERNAL_API_SECRET?.trim() || "";
  if (!internalSecret && process.env.VERCEL === "1") {
    return NextResponse.json(
      { error: "INTERNAL_API_SECRET is not configured. Add it in your Vercel environment variables." },
      { status: 503 },
    );
  }

  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (internalSecret) {
    headers["x-internal-secret"] = internalSecret;
  }
  if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim()) {
    headers["x-vercel-protection-bypass"] = process.env.VERCEL_AUTOMATION_BYPASS_SECRET.trim();
  }

  try {
    const response = await fetch(remoteUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        scholarUrl: params.scholarUrl,
        mode: params.mode,
        sortMode: params.sortMode,
        limit: params.limit,
        country: params.country,
        sleepMin: 5,
        sleepMax: 8,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(130_000),
    });

    const text = await response.text();
    let payload: PipelinePayload;
    try {
      payload = JSON.parse(text) as PipelinePayload;
    } catch {
      console.error("Remote Scholar pipeline returned non-JSON", response.status, text.slice(0, 300));
      return NextResponse.json(
        { error: "The Scholar pipeline returned an unexpected response." },
        { status: 502 },
      );
    }

    if (!response.ok || payload.error) {
      const status = response.status >= 400 && response.status < 600 ? response.status : 400;
      return NextResponse.json(
        { error: payload.error || "Could not run the Google Scholar pipeline." },
        { status },
      );
    }

    return formatScholarResponse(payload);
  } catch (error: unknown) {
    console.error("Remote Scholar pipeline request failed", error);
    return NextResponse.json(
      { error: "Could not reach the Google Scholar pipeline. Verify the profile URL and try again." },
      { status: 502 },
    );
  }
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const scholarUrl = typeof body.scholarUrl === "string" ? body.scholarUrl.trim() : "";
  if (!scholarUrl || scholarUrl.length > 500) {
    return NextResponse.json({ error: "Enter a valid Google Scholar profile URL or ID." }, { status: 400 });
  }

  const mode = body.mode === "profile" ? "profile" : "match";
  const sortMode = body.sortMode === "peer" ? "peer" : "highest";
  const rawCountries = Array.isArray(body.countries)
    ? body.countries.filter((c): c is string => typeof c === "string")
    : typeof body.country === "string"
      ? body.country
      : "";
  const countryCodes = parseCountryList(rawCountries);
  if (mode === "match" && !countryCodes.length) {
    return NextResponse.json(
      { error: "Please select at least one interested country before searching." },
      { status: 400 },
    );
  }
  const limitRaw = typeof body.limit === "number" && Number.isFinite(body.limit) ? Math.round(body.limit) : 12;
  const limit = Math.max(1, Math.min(15, limitRaw));
  const country = countryCodes.join(",");

  const params: PipelineParams = { scholarUrl, mode, sortMode, limit, country };
  const remoteUrl = resolveRemotePipelineUrl();
  const run = () => (remoteUrl ? runRemotePipeline(remoteUrl, params) : runLocalPipeline(params));

  // Importing your own profile is free; only match runs use the plan allowance.
  if (mode === "profile") return run();
  const quota = await spendQuota(user, "scholar_runs");
  if (quota.denied) return quota.denied;
  const response = await run();
  if (!response.ok) await quota.refund();
  return response;
}

async function runLocalPipeline({ scholarUrl, mode, sortMode, limit, country }: PipelineParams) {
  const pythonBin = resolvePythonBin();
  const scriptPath = path.join(process.cwd(), "python", "scholar_pipeline.py");
  const args = [
    scriptPath,
    scholarUrl,
    "--mode",
    mode,
    "--sort",
    sortMode,
    "--limit",
    String(limit),
    "--sleep-min",
    "5",
    "--sleep-max",
    "8",
    "--json",
  ];
  if (country) {
    args.push("--country", country);
  }

  try {
    const { stdout } = await execFileAsync(
      pythonBin,
      args,
      {
        timeout: 120_000,
        maxBuffer: 4 * 1024 * 1024,
        env: { ...process.env, PYTHONIOENCODING: "utf-8" },
      },
    );

    const payload = JSON.parse(stdout) as PipelinePayload;
    if (payload.error) {
      return NextResponse.json({ error: payload.error }, { status: 400 });
    }

    return formatScholarResponse(payload);
  } catch (error: unknown) {
    const errObj = error as { stdout?: string; stderr?: string; message?: string };
    if (errObj?.stdout) {
      try {
        const parsed = JSON.parse(errObj.stdout) as { error?: string };
        if (parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 });
      } catch {
        // ignore JSON parse fallback
      }
    }
    console.error("Scholar pipeline execution failed", errObj?.stderr || errObj?.message);
    return NextResponse.json(
      { error: "Could not run the Google Scholar pipeline. Verify the profile URL and try again." },
      { status: 502 },
    );
  }
}

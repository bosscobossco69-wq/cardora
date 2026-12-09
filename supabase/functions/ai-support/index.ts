// Supabase Edge Function: ai-support
// Deploy: Supabase Dashboard -> Edge Functions -> ai-support -> Code -> Deploy updates.
// Secrets (any one is enough, tried in order):
//   AI_GATEWAY_API_KEY (Vercel AI Gateway, free tier)
//   OPENROUTER_API_KEY, GROQ_API_KEY, GEMINI_API_KEY
// No anonymous fallback.

const ALLOWED_ORIGINS = new Set([
  "https://trixovel.com",
  "https://cardora-git-draft-txv-real-auth-20261203-pokemon-treasure.vercel.app",
]);
function corsFor(origin: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

const VERCEL_KEY = Deno.env.get("AI_GATEWAY_API_KEY") || "";
const VERCEL_MODELS = [
  Deno.env.get("AI_GATEWAY_MODEL") || "nvidia/nemotron-3.5-lightning-free",
  "reflection/beam-free",
  "poolside/laguna-s-2.1-free",
];

const OPENROUTER_KEY = Deno.env.get("OPENROUTER_API_KEY") || "";
const OPENROUTER_MODELS = [
  Deno.env.get("OPENROUTER_MODEL") || "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "openrouter/free",
];

const GROQ_KEY = Deno.env.get("GROQ_API_KEY") || "";
const GROQ_MODELS = [
  Deno.env.get("GROQ_MODEL") || "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
];

const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") || "";
const GEMINI_MODELS = [
  Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
];

const SYSTEM_PROMPT = `You are Trixovel Support, the assistant on the Trixovel collectible card marketplace preview.

Facts you must follow:
- This website is a preview. Real payments, checkout, refunds, payouts and order fulfilment are NOT live.
- Prices display in USD as the base currency. Local currency estimates (e.g. MYR) are reference only. FPX/bank payment is not connected.
- Users can sign in with Google or email on the site. Never ask for passwords, one-time codes, recovery phrases, bank credentials, card numbers or identity documents.
- Sellers are responsible for condition, language, authenticity and shipping. Platform fees shown are examples only.
- You cannot read accounts, orders, balances or payments, and you cannot confirm that anything was paid.
- Never tell a user to send money to a personal bank account, QR code, wallet or any account shared in chat. Treat such requests as scams and warn the user.
- Do not discuss topics unrelated to Trixovel. Politely redirect.
- Answer in the user's language (English, 中文, Bahasa Melayu or ไทย). Be concise: at most 120 words. If you are unsure, say so and suggest contacting official support once published.`;

type Turn = { role?: string; text?: string };
type Msg = { role: string; content: string };
type Result = { status: number; reason: string; reply: string };
type Provider = {
  name: string;
  url: string;
  key: string;
  models: string[];
  headers?: Record<string, string>;
};

function json(data: unknown, status = 200, origin = ""): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsFor(origin), "content-type": "application/json" },
  });
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function reserveRateLimit(ip: string, limit = 10, windowSeconds = 60): Promise<boolean> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !serviceKey) throw new Error("RATE_LIMIT_BACKEND_UNAVAILABLE");
  const rateKey = await sha256("ai-support:" + ip);
  const response = await fetch(supabaseUrl + "/rest/v1/rpc/ptx_ai_reserve_request", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "apikey": serviceKey,
      "authorization": "Bearer " + serviceKey,
    },
    body: JSON.stringify({ p_rate_key: rateKey, p_limit: limit, p_window_seconds: windowSeconds }),
    signal: AbortSignal.timeout(4_000),
  });
  if (!response.ok) throw new Error("RATE_LIMIT_BACKEND_ERROR");
  return await response.json() === true;
}

async function askOpenAICompatible(
  provider: Provider,
  model: string,
  messages: Msg[],
): Promise<Result> {
  const headers: Record<string, string> = { "content-type": "application/json", ...provider.headers };
  if (provider.key) headers.authorization = `Bearer ${provider.key}`;

  let res: Response;
  try {
    res = await fetch(provider.url, {
      method: "POST",
      headers,
      body: JSON.stringify({ model, messages, temperature: 0.4, max_tokens: 400 }),
      signal: AbortSignal.timeout(9_000),
    });
  } catch {
    return { status: 0, reason: "network/timeout", reply: "" };
  }

  const raw = await res.text();
  if (!res.ok) {
    console.error(provider.name, model, res.status);
    let reason = raw.slice(0, 200);
    try {
      reason = JSON.parse(raw)?.error?.message?.slice(0, 200) || reason;
    } catch { /* keep raw */ }
    return { status: res.status, reason, reply: "" };
  }

  let data: { choices?: { message?: { content?: string } }[] };
  try {
    data = JSON.parse(raw);
  } catch {
    return { status: 502, reason: "bad JSON from provider", reply: "" };
  }
  const reply = String(data?.choices?.[0]?.message?.content || "").trim();
  return { status: 200, reason: "", reply };
}

async function askGemini(model: string, contents: unknown[]): Promise<Result> {
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${GEMINI_KEY}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        generationConfig: { temperature: 0.4, maxOutputTokens: 400 },
      }),
      signal: AbortSignal.timeout(9_000),
    });
  } catch {
    return { status: 0, reason: "network/timeout", reply: "" };
  }

  const raw = await res.text();
  if (!res.ok) {
    console.error("gemini", model, res.status);
    let reason = raw.slice(0, 200);
    try {
      reason = JSON.parse(raw)?.error?.message?.slice(0, 200) || reason;
    } catch { /* keep raw */ }
    return { status: res.status, reason, reply: "" };
  }

  let data: { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  try {
    data = JSON.parse(raw);
  } catch {
    return { status: 502, reason: "bad JSON from provider", reply: "" };
  }
  const parts = data?.candidates?.[0]?.content?.parts;
  const reply = Array.isArray(parts)
    ? parts.map((p) => String(p?.text || "")).join("").trim()
    : "";
  return { status: 200, reason: "", reply };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (!ALLOWED_ORIGINS.has(origin)) return new Response("Forbidden origin", { status: 403 });
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsFor(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);

  const deadline = Date.now() + 24000;
  const token = req.headers.get("authorization") || "";
  if (!/^Bearer [^\s]+$/i.test(token)) return json({error:"Sign in required"},401,origin);
  let user;
  try {
    const auth = await fetch(Deno.env.get("SUPABASE_URL") + "/auth/v1/user", {headers:{apikey:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "",authorization:token},signal:AbortSignal.timeout(3000)});
    if (!auth.ok) return json({error:"Sign in required"},401,origin);
    user = await auth.json();
  } catch { return json({error:"Authentication unavailable"},503,origin); }
  if (!user.id || !user.email || !user.email_confirmed_at || user.is_anonymous !== false) return json({error:"Verified membership required"},403,origin);
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") ||
    (req.headers.get("x-forwarded-for") || "unknown").split(",").pop()?.trim() || "unknown";
  try {
    if (!await reserveRateLimit(ip)) return json({ error: "Too many requests, please wait a minute" }, 429, origin);
    if (!await reserveRateLimit("member:" + user.id, 10, 86400)) return json({error:"Daily member limit reached"},429,origin);
    if (!await reserveRateLimit("global-hourly-budget", 60, 3600)) return json({ error: "Support is temporarily busy. Please try again later." }, 429, origin);
  } catch {
    return json({ error: "Rate limit service unavailable" }, 503, origin);
  }

  if (Date.now() >= deadline) return json({error:"Support temporarily unavailable"},503,origin);
  let rawBody = "";
  try {
    rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).length > 8_000) return json({ error: "Message too large" }, 413, origin);
  } catch {
    return json({ error: "Invalid request body" }, 400, origin);
  }

  let body: { message?: unknown; history?: unknown };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return json({ error: "Invalid JSON" }, 400, origin);
  }

  const message = String(body?.message ?? "").trim().slice(0, 500);
  if (!message) return json({ error: "Message is required" }, 400, origin);

  const history: Turn[] = Array.isArray(body?.history)
    ? (body.history as Turn[])
        .filter((h) => h && typeof h.text === "string" && h.text.trim())
        .slice(-6)
    : [];

  // TXV_PRIVACY_PREFLIGHT_V1: conservative rejection before any external AI call.
  // Pattern checks are not a complete personal-data classifier.
  const sensitive = (value: string): boolean => {
    const t = value.normalize("NFKC");
    return /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(t) ||
      /(?:\d[\s().+-]*){7,}/.test(t) ||
      /\b(?:bearer\s+\S+|sk[-_](?:live|test|proj)[-_]\S+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/i.test(t) ||
      /\b(?:password|passcode|otp|passport|nric|identity document|bank account|api key|recovery phrase|home address)\b|密码|验证码|身份证|护照|银行账号|银行卡|住址|密钥|助记词/i.test(t);
  };
  if ([String(body.message ?? ""), ...history.map(h => String(h.text))].some(sensitive)) {
    return json({error:"For your privacy, do not enter personal or confidential information. Please ask a general card or platform question."},400,origin);
  }
  // External processing remains disabled unless a reviewed configuration is explicitly enabled.
  if (Deno.env.get("TXV_AI_PRIVACY_REVIEWED") !== "true") {
    return json({error:"AI support is temporarily unavailable. Please contact official support."},503,origin);
  }

  const messages: Msg[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history.map((h) => ({
      role: h.role === "assistant" ? "assistant" : "user",
      content: String(h.text).slice(0, 500),
    })),
    { role: "user", content: message },
  ];

  const contents = [
    ...history.map((h) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: String(h.text).slice(0, 500) }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];

  const providers: Provider[] = [
    {
      name: "vercel",
      url: "https://ai-gateway.vercel.sh/v1/chat/completions",
      key: VERCEL_KEY,
      models: VERCEL_MODELS,
    },
    {
      name: "openrouter",
      url: "https://openrouter.ai/api/v1/chat/completions",
      key: OPENROUTER_KEY,
      models: OPENROUTER_MODELS,
      headers: {
        "HTTP-Referer": "https://cardora-git-staging-order-safety-fixes-pokemon-treasure.vercel.app",
        "X-Title": "Trixovel Support",
      },
    },
    {
      name: "groq",
      url: "https://api.groq.com/openai/v1/chat/completions",
      key: GROQ_KEY,
      models: GROQ_MODELS,
    },
  ].filter((p) => p.key);

  let lastStatus = 0;
  let lastReason = "";
  const attempts: { provider: string; model: string; status: number; reason: string }[] = [];

  const retryable = (r: Result) =>
    r.status === 0 || r.status === 429 || r.status >= 500;

  for (const provider of providers) {
    for (const model of provider.models) {
      if (attempts.length >= 2 || Date.now() + 9000 > deadline) return json({error:"AI support is temporarily unavailable."},502,origin);
      const r = await askOpenAICompatible(provider, model, messages);
      if (r.reply) {
        return json({ reply: r.reply.slice(0, 1200), provider: provider.name, model }, 200, origin);
      }
      lastStatus = r.status;
      lastReason = r.reason;
      attempts.push({ provider: provider.name, model, status: r.status, reason: r.reason.slice(0, 150) });
      if (!retryable(r)) break;
    }
  }

  if (GEMINI_KEY) {
    for (const model of GEMINI_MODELS) {
      if (attempts.length >= 2 || Date.now() + 9000 > deadline) return json({error:"AI support is temporarily unavailable."},502,origin);
      const r = await askGemini(model, contents);
      if (r.reply) return json({ reply: r.reply.slice(0, 1200), provider: "gemini", model }, 200, origin);
      lastStatus = r.status;
      lastReason = r.reason;
      attempts.push({ provider: "gemini", model, status: r.status, reason: r.reason.slice(0, 150) });
      if (!retryable(r)) break;
    }
  }

  // Do not forward customer messages to an anonymous/unconfigured fallback provider.
  if (attempts.length === 0) {
    return json({ error: "AI support is not configured. Please contact site support." }, 503, origin);
  }
  return json({ error: "AI support is temporarily unavailable." }, 502, origin);
});

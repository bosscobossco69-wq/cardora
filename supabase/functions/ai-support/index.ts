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

// TXV_OPENROUTER_ROUTING_V1
const approvedOpenRouterProviders = (Deno.env.get("TXV_OPENROUTER_APPROVED_PROVIDERS") || "").split(",").map(s => s.trim()).filter(Boolean);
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
      body: JSON.stringify({ model, messages, temperature: 0.4, max_tokens: 400, provider: { zdr: true, data_collection: "deny", allow_fallbacks: false, only: approvedOpenRouterProviders } }),
      redirect: "error",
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
  // TXV_LOCAL_KNOWLEDGE_V1: exact FAQ intents only; never infer account status.
  const faq = message.normalize("NFKC").toLowerCase().replace(/[?？。.!！]+$/g, "").replace(/\s+/g, " ").trim();
  const localAnswers: Record<string, string> = Object.create(null);
  const entries: [string[], string][] = [
    [["is membership free", "is registration free", "how to register"], "Membership is free. Use the site's sign-in or registration page and verify your email."],
    [["注册免费吗", "会员免费吗", "如何注册", "怎么注册"], "会员注册免费。请通过网站登录或注册页面完成邮箱验证。"],
    [["can i buy cards", "how to buy cards", "how to sell cards", "can i pay now"], "Real trading and payments are not open yet. Do not send money to anyone claiming to accept payment on behalf of TRIXOVEL."],
    [["怎么买卡", "如何购买卡牌", "如何卖卡", "可以付款吗"], "目前尚未开放真实交易及付款。请勿向声称代表 TRIXOVEL 收款的个人转账。"],
    [["what is pokemon card collecting", "what is pokémon card collecting"], "Collecting Pokémon cards involves organizing cards by set, character, rarity or condition. Learn the card number and condition before buying; rarity alone does not establish authenticity or value."],
    [["请用中文介绍宝可梦卡牌收藏, 回答不超过100字", "什么是宝可梦卡牌收藏", "如何收藏宝可梦卡牌"], "宝可梦卡牌收藏可按系列、角色、稀有度及品相分类。建议先了解卡牌编号、版本及保存方式，稀有度不代表真伪或保证价值。"],
    [["what are the seller fees", "seller fee", "platform fees"], "The planned seller platform fee is 5% of merchandise value. Trading is not open yet; final applicable terms must be confirmed before launch."],
    [["卖家手续费", "平台收费", "卖家手续费是多少"], "计划中的卖家平台手续费为商品金额的5%。目前交易尚未开放，最终适用条款须在上线前确认。"],
    // TXV_FAQ_EXPANSION_V2
    [["邀请奖励", "邀请好友有什么奖励", "积分可以提现吗", "积分规则"], "计划中的邀请奖励为符合条件的好友商品消费金额的0.5%，100积分等于RM1，仅用于购物抵扣，不可提现。奖励尚未开放。"],
    [["referral rewards", "how do referral rewards work", "can i withdraw points"], "Planned referral rewards are 0.5% of qualifying referred merchandise purchases. 100 points equal RM1 in shopping credit; points cannot be withdrawn. Rewards are not live."],
    [["合作伙伴佣金", "代理佣金是多少", "合作伙伴收费"], "计划中的合作伙伴佣金为平台手续费的25%，并非商品金额的25%。合作伙伴佣金尚未开放。"],
    [["partner commission", "affiliate commission"], "Planned affiliate commission is 25% of the platform fee, not 25% of the merchandise price. Commissions are not live."],
    [["卡牌审核", "卡牌审核流程", "审核是否保证正品"], "计划中的卡牌审核包括商品资料、照片、品相及卖家资格。审核不代表保证卡牌真伪。目前真实交易尚未开放。"],
    [["card review", "does review guarantee authenticity"], "Planned listing review covers card details, photos, condition and seller eligibility. Review does not guarantee authenticity. Trading is not live."],
    [["如何退款", "退款规则", "怎么退款"], "目前真实付款及退款尚未开放。请勿向个人转账。如遇可疑付款请求，请联系官方客服。"],
    [["refund policy", "how to get a refund", "how do i get a refund"], "Real payments and refunds are not live. Do not transfer money to individuals. Contact official support about suspicious payment requests."],
    [["how to contact support", "contact support"], "Use the official support page at https://trixovel.com/support.html."],
    [["如何联系客服", "联系客服"], "请通过官方客服页面 https://trixovel.com/support.html 联系我们。"]
  ];
  for (const [questions, answer] of entries) for (const question of questions) localAnswers[question] = answer;
  if (Object.hasOwn(localAnswers, faq)) {
    return json({reply:localAnswers[faq], provider:"local", model:"txv-faq-v1"},200,origin);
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

  // Require verified regional access and strict account-level ZDR settings before enabling.
  const approvedModel = Deno.env.get("OPENROUTER_MODEL") || "";
  if (!OPENROUTER_KEY || !approvedOpenRouterProviders.length || !approvedModel ||
      /^(openrouter\/|.*:online$)/i.test(approvedModel) ||
      Deno.env.get("TXV_OPENROUTER_EU_ZDR_VERIFIED") !== "true") {
    return json({error:"AI support is temporarily unavailable."},503,origin);
  }
  const providers: Provider[] = [{
    name: "openrouter",
    url: "https://eu.openrouter.ai/api/v1/chat/completions",
    key: OPENROUTER_KEY,
    models: [approvedModel],
    headers: {"HTTP-Referer":"https://trixovel.com","X-Title":"Trixovel Support"},
  }];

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

  // Do not forward customer messages to an anonymous/unconfigured fallback provider.
  if (attempts.length === 0) {
    return json({ error: "AI support is not configured. Please contact site support." }, 503, origin);
  }
  return json({ error: "AI support is temporarily unavailable." }, 502, origin);
});

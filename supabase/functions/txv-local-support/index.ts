// Supabase Edge Function: ai-support
// Deploy: Supabase Dashboard -> Edge Functions -> ai-support -> Code -> Deploy updates.
// External AI: reviewed OpenRouter configuration only. Local FAQ requires no provider key.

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

// TXV_OPENROUTER_ROUTING_V1
const approvedOpenRouterProviders = (Deno.env.get("TXV_OPENROUTER_APPROVED_PROVIDERS") || "").split(",").map(s => s.trim()).filter(Boolean);
const OPENROUTER_KEY = Deno.env.get("OPENROUTER_API_KEY") || "";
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
  // TXV_FAQ_NORMALIZATION_V3
  const normalizeFaq = (value: string) => value.normalize("NFKC").toLowerCase().trim().replace(/[?？。.!！]+$/g, "").replace(/\s+/g, " ").replace(/\s*,\s*/g, ",").trim();
  const faq = normalizeFaq(message);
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
  for (const [questions, answer] of entries) for (const question of questions) localAnswers[normalizeFaq(question)] = answer;
  if (Object.hasOwn(localAnswers, faq)) {
    return json({reply:localAnswers[faq], provider:"local", model:"txv-faq-v1"},200,origin);
  }

  // TXV_DEMO_FAQ_V2: conservative local matching; no external calls.
  const lang = /[\u0E00-\u0E7F]/.test(message) ? "th" : /[\u3400-\u9FFF]/.test(message) ? "zh" : /\b(?:kad|keahlian|bagaimana|percuma|palsu|keadaan|simpan|yuran)\b/i.test(message) ? "ms" : "en";
  const replies = {
    fake: {en:"Compare the card number, artwork, fonts, print quality and back with an official reference for the same edition. No single visual check proves authenticity. Seek expert review if uncertain.",zh:"请对照同版本官方资料，检查编号、图案、字体、印刷及卡背。单一特征不能证明真伪，有疑问请寻求专业鉴定。",ms:"Bandingkan nombor kad, ilustrasi, fon, cetakan dan belakang kad dengan rujukan rasmi edisi yang sama. Satu ciri sahaja tidak membuktikan ketulenan.",th:"เปรียบเทียบเลขการ์ด ภาพ ตัวอักษร งานพิมพ์ และด้านหลังกับข้อมูลทางการของรุ่นเดียวกัน ไม่มีจุดตรวจเดียวที่ยืนยันของแท้ได้"},
    condition:{en:"Check corners, edges, surface and centering. Store cards in protective sleeves in a dry place away from sunlight. Condition does not establish authenticity.",zh:"检查四角、边缘、表面及居中情况。使用保护卡套，干燥避光保存。品相不能证明真伪。",ms:"Periksa bucu, tepi, permukaan dan kedudukan cetakan. Simpan dalam sarung pelindung di tempat kering dan jauh daripada cahaya matahari.",th:"ตรวจมุม ขอบ พื้นผิว และการจัดกึ่งกลาง เก็บในซองป้องกันในที่แห้งและหลีกเลี่ยงแสงแดด"},
    membership:{en:"Membership is free. Register and verify your email.",zh:"会员注册免费，请注册并验证邮箱。",ms:"Keahlian adalah percuma. Daftar dan sahkan e-mel anda.",th:"สมัครสมาชิกฟรี โปรดสมัครและยืนยันอีเมล"},
    fallback:{en:"I can answer general questions about membership, card authenticity, condition and platform rules. I do not have a verified answer to this question. Please rephrase or contact official support.",zh:"我可以回答会员、卡牌真伪、品相及平台规则等常见问题。此问题暂无已核实答案，请换一种问法或联系官方客服。",ms:"Saya boleh menjawab soalan umum tentang keahlian, ketulenan kad, keadaan kad dan peraturan platform. Tiada jawapan yang disahkan untuk soalan ini. Sila ubah soalan atau hubungi sokongan rasmi.",th:"ฉันตอบคำถามทั่วไปเกี่ยวกับสมาชิก ความแท้ สภาพการ์ด และกฎแพลตฟอร์มได้ แต่ยังไม่มีคำตอบที่ยืนยันสำหรับคำถามนี้ โปรดถามใหม่หรือติดต่อฝ่ายสนับสนุน"}
  };
  const card = /\b(?:card|cards|kad)\b|卡牌|宝可梦|寶可夢|การ์ด/.test(faq);
  const fake = card && /\b(?:fake|counterfeit|authenticity|genuine|palsu|ketulenan)\b|真伪|真假|假卡|辨别|真偽|ของแท้|ปลอม/.test(faq);
  const condition = card && /\b(?:condition|storage|store|protect|keadaan|simpan)\b|品相|保存|保护|สภาพ|เก็บ/.test(faq);
  const membership = /(?:membership|registration|keahlian|会员|會員|注册|สมัครสมาชิก)/.test(faq) && /(?:free|percuma|免费|免費|ฟรี)/.test(faq);
  // TXV_DEMO_FAQ_V3: English default, Chinese secondary.
  const extra = [
    {match: /\b(?:card number|collector number|set number)\b|卡牌编号|卡片编号|卡号/, en:"A collector number identifies a card within its set, often shown as a number such as 025/198. Compare the set, language and edition as well; the number alone does not establish authenticity.", zh:"卡牌编号用于识别系列中的卡牌，例如025/198。还应核对系列、语言及版本，编号本身不能证明真伪。"},
    {match: /\b(?:rarity|rare cards|sar|sir|illustration rare)\b|稀有度|稀有卡/, en:"Rarity markings depend on the set, language and era. Check the official set list for the exact card. Rarity does not guarantee market value or authenticity.", zh:"稀有度标记因系列、语言及发行时期而异，请查阅对应官方卡表。稀有度不保证市场价值或真伪。"},
    {match: /\b(?:grading|graded card|psa|bgs|cgc)\b|卡牌评级|卡片评级|送评/, en:"Professional grading assesses card condition under the grading company's standards. Check the certificate and holder against the issuer's records. A grade does not guarantee resale value.", zh:"专业评级按照评级机构标准评估卡牌品相。请通过机构官方记录核对证书及封装，评级不保证转售价值。"}
  ];
  const intent = fake ? "fake" : condition ? "condition" : membership ? "membership" : "fallback";
  const extraMatches = extra.filter(x => x.match.test(faq));
  if (intent === "fallback" && extraMatches.length === 1) {
    return json({reply:lang === "zh" ? extraMatches[0].zh : extraMatches[0].en,provider:"local",model:"txv-faq-v3"},200,origin);
  }
  return json({reply:replies[intent][lang],provider:"local",model:"txv-faq-v3"},200,origin);
});

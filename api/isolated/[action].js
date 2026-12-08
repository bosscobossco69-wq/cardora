// Generated from payment-draft/isolated-vercel-entry.ts. Do not edit by hand.
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// payment-draft/isolated-vercel-entry.ts
var isolated_vercel_entry_exports = {};
__export(isolated_vercel_entry_exports, {
  default: () => isolated_vercel_entry_default
});
module.exports = __toCommonJS(isolated_vercel_entry_exports);

// payment-draft/stripe-seller-state.ts
function stripeSellerState(account, expectedAccountId, local) {
  if (account.id !== expectedAccountId || !/^acct_[A-Za-z0-9]+$/.test(expectedAccountId) || account.livemode !== false || account.closed !== false) throw new Error("INVALID_STRIPE_ACCOUNT");
  const merchant = account.configuration?.merchant;
  if (merchant?.applied !== true) throw new Error("MERCHANT_NOT_CONFIGURED");
  return {
    ...local,
    accountId: expectedAccountId,
    accountCountry: account.identity?.country ?? "",
    livemode: false,
    cardPaymentsStatus: merchant.capabilities?.card_payments?.status ?? "unknown",
    payoutsEnabled: merchant.capabilities?.stripe_balance?.payouts?.status === "active"
  };
}

// payment-draft/seller-payment-policy.ts
function sellerPaymentBlockers(s) {
  const reasons = [];
  if (s.userStatus !== "active" || s.sellerStatus !== "approved" || s.verificationStatus !== "verified") reasons.push("SELLER_NOT_APPROVED");
  if (s.country !== "MY" || s.accountCountry !== "MY") reasons.push("COUNTRY_NOT_SUPPORTED");
  if (!/^acct_[A-Za-z0-9]+$/.test(s.accountId)) reasons.push("ACCOUNT_MISSING");
  if (s.livemode !== false) reasons.push("LIVE_MODE_DISABLED");
  if (s.cardPaymentsStatus !== "active" || s.payoutsEnabled !== true) reasons.push("STRIPE_NOT_READY");
  return reasons;
}

// payment-draft/isolated-seller-adapter.ts
var origin = "https://crqqockaetgacddxkqpb.supabase.co";
var platform = "acct_1UbuWvDNJlzqcLqZ";
function isolatedSellerService(config, transport = fetch) {
  if (config.projectUrl !== origin || !config.serviceKey || config.platformAccountId !== platform || !/^rk_test_[A-Za-z0-9]+$/.test(config.restrictedKey)) throw Error("SANDBOX_CONFIG_REQUIRED");
  return async (orderId, authUserId) => {
    const res = await transport(origin + "/rest/v1/rpc/txv_isolated_sandbox_seller_lookup", { method: "POST", headers: { apikey: config.serviceKey, Authorization: "Bearer " + config.serviceKey, "Content-Type": "application/json" }, body: JSON.stringify({ p_order: orderId, p_auth_user: authUserId }), redirect: "error", signal: AbortSignal.timeout(1e4) });
    if (!res.ok) throw Error("SELLER_LOOKUP_FAILED");
    const local = await res.json();
    if (!local || typeof local.accountId !== "string" || !/^acct_[A-Za-z0-9]+$/.test(local.accountId) || local.accountId === platform || local.country !== "MY" || local.userStatus !== "active" || local.sellerStatus !== "approved" || local.verificationStatus !== "verified") throw Error("SELLER_NOT_READY");
    const headers = { Authorization: "Bearer " + config.restrictedKey, "Stripe-Version": "2026-11-18.endive" };
    const get = async (url) => {
      const r = await transport(url, { headers, redirect: "error", signal: AbortSignal.timeout(1e4) });
      if (!r.ok) throw Error("STRIPE_LOOKUP_FAILED");
      return await r.json();
    };
    if ((await get("https://api.stripe.com/v1/account")).id !== platform) throw Error("STRIPE_PLATFORM_MISMATCH");
    const account = await get("https://api.stripe.com/v2/core/accounts/" + local.accountId + "?include%5B%5D=identity&include%5B%5D=configuration.merchant");
    const state = stripeSellerState(account, local.accountId, { country: local.country, userStatus: local.userStatus, sellerStatus: local.sellerStatus, verificationStatus: local.verificationStatus });
    if (sellerPaymentBlockers(state).length) throw Error("SELLER_NOT_READY");
    return state;
  };
}

// payment-draft/isolated-demo-auth.ts
var project = "https://crqqockaetgacddxkqpb.supabase.co";
async function verifyIsolatedBuyer(token, publicKey, transport = fetch) {
  if (!token || !publicKey || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) throw Error("AUTH_REQUIRED");
  const response = await transport(project + "/auth/v1/user", { headers: { apikey: publicKey, Authorization: "Bearer " + token }, redirect: "error", signal: AbortSignal.timeout(1e4) });
  if (!response.ok) throw Error("AUTH_INVALID");
  const user = await response.json();
  if (!user || typeof user.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id) || user.is_anonymous !== false || user.role !== "authenticated" || typeof user.email_confirmed_at !== "string" || !Number.isFinite(Date.parse(user.email_confirmed_at))) throw Error("BUYER_NOT_ELIGIBLE");
  return user.id;
}

// payment-draft/isolated-demo-rpc-adapters.ts
function isolatedSandboxCheckoutBinder(config, transport = fetch) {
  const ref = config.projectRef;
  if (!/^[a-z0-9]{20}$/.test(ref) || ref !== "crqqockaetgacddxkqpb" || ref !== config.approvedSandboxRef || !config.serviceKey) throw Error("ISOLATED_DATABASE_REQUIRED");
  return async (binding) => {
    const response = await transport("https://" + ref + ".supabase.co/rest/v1/rpc/txv_isolated_sandbox_checkout_bind", { method: "POST", headers: { apikey: config.serviceKey, Authorization: "Bearer " + config.serviceKey, "Content-Type": "application/json" }, body: JSON.stringify(binding), redirect: "error", signal: AbortSignal.timeout(1e4) });
    if (!response.ok) throw Error("CHECKOUT_BIND_RPC_FAILED");
    const status = await response.json();
    if (status !== "bound" && status !== "already_bound") throw Error("CHECKOUT_BIND_RPC_INVALID");
    return status;
  };
}
function isolatedSandboxCheckoutPreflight(config, transport = fetch) {
  const ref = config.projectRef;
  if (!/^[a-z0-9]{20}$/.test(ref) || ref !== "crqqockaetgacddxkqpb" || ref !== config.approvedSandboxRef || !config.serviceKey) throw Error("ISOLATED_DATABASE_REQUIRED");
  return async (input) => {
    if (input.p_agent !== false) throw Error("AGENT_ATTRIBUTION_NOT_READY");
    const { p_agent: _agent, ...attempt } = input;
    const response = await transport("https://" + ref + ".supabase.co/rest/v1/rpc/txv_isolated_sandbox_begin_attempt", { method: "POST", headers: { apikey: config.serviceKey, Authorization: "Bearer " + config.serviceKey, "Content-Type": "application/json" }, body: JSON.stringify(attempt), redirect: "error", signal: AbortSignal.timeout(1e4) });
    if (!response.ok) throw Error("CHECKOUT_PREFLIGHT_RPC_FAILED");
    if (await response.json() !== "eligible") throw Error("CHECKOUT_PREFLIGHT_RPC_INVALID");
    return "eligible";
  };
}

// payment-draft/fee-calculation.ts
function quotePayment(itemSen, shippingSen, eligibleAgent) {
  if (!Number.isSafeInteger(itemSen) || itemSen <= 0 || !Number.isSafeInteger(shippingSen) || shippingSen < 0 || typeof eligibleAgent !== "boolean") throw new Error("INVALID_AMOUNT");
  const total = itemSen + shippingSen;
  if (!Number.isSafeInteger(total) || total > 99999999) throw new Error("INVALID_TOTAL");
  const platformFee = Math.floor((itemSen * 5 + 50) / 100);
  const agentFee = eligibleAgent ? Math.floor((platformFee * 25 + 50) / 100) : 0;
  return { currency: "myr", total, platformFee, agentFee, platformNet: platformFee - agentFee, sellerBeforeProcessingFees: total - platformFee };
}

// payment-draft/checkout-request.ts
function checkoutRequest(orderId, seller, itemSen, shippingSen, eligibleAgent) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId)) throw new Error("INVALID_ORDER");
  if (sellerPaymentBlockers(seller).length) throw new Error("SELLER_NOT_READY");
  const q = quotePayment(itemSen, shippingSen, eligibleAgent);
  if (q.total < 200 || q.platformFee <= 0 || q.platformFee >= q.total) throw new Error("INVALID_CHECKOUT_AMOUNT");
  const body = new URLSearchParams({
    "mode": "payment",
    "integration_identifier": "txv-sandbox-checkout-qmvtjzpk",
    "line_items[0][price_data][currency]": "myr",
    "line_items[0][price_data][product_data][name]": "Trading card order",
    "line_items[0][price_data][unit_amount]": String(itemSen),
    "line_items[0][quantity]": "1",
    "payment_intent_data[application_fee_amount]": String(q.platformFee),
    "payment_intent_data[metadata][txv_order_id]": orderId,
    "metadata[txv_order_id]": orderId,
    "success_url": "https://cardora-git-draft-txv-real-auth-20261203-pokemon-treasure.vercel.app/",
    "cancel_url": "https://cardora-git-draft-txv-real-auth-20261203-pokemon-treasure.vercel.app/"
  });
  if (shippingSen > 0) {
    body.set("line_items[1][price_data][currency]", "myr");
    body.set("line_items[1][price_data][product_data][name]", "Shipping");
    body.set("line_items[1][price_data][unit_amount]", String(shippingSen));
    body.set("line_items[1][quantity]", "1");
  }
  return { body, headers: { "Stripe-Account": seller.accountId, "Idempotency-Key": "txv-test-checkout-" + orderId }, quote: q };
}

// payment-draft/stripe-checkout-client.ts
async function createSandboxCheckout(config, order, transport = fetch) {
  if (config.platformAccountId !== "acct_1UbuWvDNJlzqcLqZ" || !/^rk_test_[A-Za-z0-9]+$/.test(config.restrictedKey)) throw Error("SANDBOX_CONFIG_REQUIRED");
  const request = checkoutRequest(order.id, order.seller, order.itemSen, order.shippingSen, order.agentEligible);
  const headers = { Authorization: "Bearer " + config.restrictedKey, "Stripe-Version": "2026-11-18.endive" };
  const platform2 = await transport("https://api.stripe.com/v1/account", { headers, redirect: "error", signal: AbortSignal.timeout(1e4) });
  if (!platform2.ok) throw Error("STRIPE_PLATFORM_CHECK_FAILED");
  const account = await platform2.json();
  if (account.id !== config.platformAccountId) throw Error("STRIPE_PLATFORM_MISMATCH");
  const response = await transport("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { ...headers, ...request.headers, "Content-Type": "application/x-www-form-urlencoded" }, body: request.body, redirect: "error", signal: AbortSignal.timeout(15e3) });
  if (!response.ok) throw Error("STRIPE_CHECKOUT_FAILED");
  const session = await response.json();
  if (session.object !== "checkout.session" || session.livemode !== false || !/^cs_test_[A-Za-z0-9_]+$/.test(session.id ?? "") || session.mode !== "payment" || session.currency !== "myr" || session.amount_total !== request.quote.total || session.metadata?.txv_order_id !== order.id || typeof session.url !== "string") throw Error("STRIPE_SESSION_MISMATCH");
  const url = new URL(session.url);
  if (url.origin !== "https://checkout.stripe.com" || url.username || url.password) throw Error("STRIPE_CHECKOUT_URL_INVALID");
  return { sessionId: session.id, checkoutUrl: url.href, accountId: order.seller.accountId, quote: request.quote };
}

// payment-draft/sandbox-checkout-orchestrator.ts
async function prepareSandboxCheckout(config, order, authUserId, preflight, bind, transport = fetch) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(authUserId)) throw Error("AUTH_REQUIRED");
  const fields2 = { p_order: order.id, p_account: order.seller.accountId, p_item: order.itemSen, p_shipping: order.shippingSen, p_agent: order.agentEligible };
  if (await preflight({ ...fields2, p_auth_user: authUserId }) !== "eligible") throw Error("CHECKOUT_PREFLIGHT_FAILED");
  const result = await createSandboxCheckout(config, order, transport);
  const status = await bind({ ...fields2, p_account: result.accountId, p_session: result.sessionId });
  if (status !== "bound" && status !== "already_bound") throw Error("CHECKOUT_BIND_FAILED");
  return { checkoutUrl: result.checkoutUrl, sessionId: result.sessionId };
}

// payment-draft/isolated-demo-checkout-handler.ts
var sandbox = "crqqockaetgacddxkqpb";
var platformAccountId = "acct_1UbuWvDNJlzqcLqZ";
var uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isolatedCheckoutHandler(config, transport = fetch) {
  if (config.projectRef !== sandbox || !config.publicKey || !config.serviceKey || config.publicKey === config.serviceKey || !/^rk_test_[A-Za-z0-9]+$/.test(config.restrictedKey)) throw Error("SANDBOX_CONFIG_REQUIRED");
  const rpcConfig = { ...config, approvedSandboxRef: sandbox };
  const preflight = isolatedSandboxCheckoutPreflight(rpcConfig, transport);
  const bind = isolatedSandboxCheckoutBinder(rpcConfig, transport);
  const reply = (body, status) => Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  return async (req) => {
    if (req.method !== "POST") return reply({ error: "METHOD_NOT_ALLOWED" }, 405);
    if (new URL(req.url).search || req.headers.get("Content-Type")?.split(";")[0] !== "application/json")
      return reply({ error: "INVALID_REQUEST" }, 400);
    const token = req.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_.-]{1,8192})$/)?.[1];
    if (!token) return reply({ error: "AUTH_REQUIRED" }, 401);
    let orderId;
    try {
      const raw = await req.text();
      if (raw.length > 128) throw Error();
      const input = JSON.parse(raw);
      if (!input || Object.keys(input).join(",") !== "orderId" || typeof input.orderId !== "string" || !uuid.test(input.orderId)) throw Error();
      orderId = input.orderId;
    } catch {
      return reply({ error: "INVALID_REQUEST" }, 400);
    }
    try {
      const auth = await verifyIsolatedBuyer(token, config.publicKey, transport);
      const context = await transport("https://" + sandbox + ".supabase.co/rest/v1/rpc/txv_isolated_checkout_context", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(1e4),
        headers: { apikey: config.serviceKey, Authorization: "Bearer " + config.serviceKey, "Content-Type": "application/json" },
        body: JSON.stringify({ p_order: orderId, p_auth_user: auth })
      });
      if (!context.ok) throw Error("CONTEXT_UNAVAILABLE");
      const order = await context.json();
      if (order === null) return reply({ error: "ORDER_NOT_AVAILABLE" }, 404);
      const id = order.accountId;
      if (typeof id !== "string" || !/^acct_[A-Za-z0-9]+$/.test(id) || !Number.isSafeInteger(order.itemSen) || !Number.isSafeInteger(order.shippingSen))
        throw Error("CONTEXT_INVALID");
      const seller = await isolatedSellerService({ projectUrl: "https://" + sandbox + ".supabase.co", serviceKey: config.serviceKey, restrictedKey: config.restrictedKey, platformAccountId }, transport)(orderId, auth);
      if (seller.accountId !== id) throw Error("SELLER_CONTEXT_MISMATCH");
      const checkout = await prepareSandboxCheckout(
        { restrictedKey: config.restrictedKey, platformAccountId },
        { id: orderId, itemSen: order.itemSen, shippingSen: order.shippingSen, seller, agentEligible: false },
        auth,
        preflight,
        bind,
        transport
      );
      return reply(checkout, 200);
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (["AUTH_REQUIRED", "AUTH_INVALID", "BUYER_NOT_ELIGIBLE"].includes(code)) return reply({ error: "AUTH_REQUIRED" }, 401);
      if (code === "SELLER_NOT_READY") return reply({ error: code }, 409);
      return reply({ error: "CHECKOUT_UNAVAILABLE" }, 503);
    }
  };
}

// payment-draft/isolated-demo-member-dashboard.ts
var project2 = "crqqockaetgacddxkqpb";
var statuses = /* @__PURE__ */ new Set(["not_applied", "pending", "approved", "rejected", "suspended"]);
var fields = { points: ["net_earned_units", "reserved_units", "consumed_units", "available_sen", "deficit_units"], commission: ["net_earned_sen", "reserved_sen", "paid_sen", "unallocated_sen", "deficit_sen"] };
function isolatedMemberDashboard(config, transport = fetch) {
  if (config.projectRef !== project2 || !config.publicKey || !config.serviceKey || config.publicKey === config.serviceKey) throw Error("ISOLATED_CONFIG_REQUIRED");
  return async (token) => {
    if (config.enabled !== true) throw Error("DASHBOARD_DISABLED");
    const auth = await verifyIsolatedBuyer(token, config.publicKey, transport);
    const response = await transport("https://" + project2 + ".supabase.co/rest/v1/rpc/txv_isolated_member_dashboard", { method: "POST", headers: { apikey: config.serviceKey, Authorization: "Bearer " + config.serviceKey, "Content-Type": "application/json" }, body: JSON.stringify({ p_auth_user: auth }), redirect: "error", signal: AbortSignal.timeout(1e4) });
    if (!response.ok) throw Error("DASHBOARD_RPC_FAILED");
    const d = await response.json();
    if (!d || !statuses.has(d.sellerStatus) || !statuses.has(d.agentStatus)) throw Error("INVALID_DASHBOARD");
    const result = { sellerStatus: d.sellerStatus, agentStatus: d.agentStatus, points: {}, commission: {} };
    for (const group of ["points", "commission"]) for (const field of fields[group]) {
      const n = d[group]?.[field];
      if (typeof n !== "number" || !Number.isSafeInteger(n) || !field.startsWith("net_earned") && n < 0) throw Error("INVALID_DASHBOARD");
      result[group][field] = n;
    }
    return result;
  };
}

// payment-draft/isolated-demo-dashboard-handler.ts
function memberDashboardHandler(config, transport = fetch) {
  const load = isolatedMemberDashboard(config, transport);
  const reply = (body, status) => Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  return async (req) => {
    if (req.method !== "GET") return reply({ error: "METHOD_NOT_ALLOWED" }, 405);
    if (new URL(req.url).search) return reply({ error: "INVALID_REQUEST" }, 400);
    if (config.enabled !== true) return reply({ error: "DASHBOARD_DISABLED" }, 503);
    const token = req.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1];
    if (!token) return reply({ error: "AUTH_REQUIRED" }, 401);
    try {
      return reply(await load(token), 200);
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      return ["AUTH_REQUIRED", "AUTH_INVALID", "BUYER_NOT_ELIGIBLE"].includes(message) ? reply({ error: "AUTH_REQUIRED" }, 401) : reply({ error: "DASHBOARD_UNAVAILABLE" }, 503);
    }
  };
}
function partnerApplicationHandler(config, transport = fetch) {
  isolatedMemberDashboard(config, transport);
  const reply = (body, status) => Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  return async (req) => {
    if (req.method !== "POST") return reply({ error: "METHOD_NOT_ALLOWED" }, 405);
    if (config.enabled !== true) return reply({ error: "APPLICATION_DISABLED" }, 503);
    if (new URL(req.url).search || req.headers.get("Content-Type")?.split(";")[0] !== "application/json") return reply({ error: "INVALID_REQUEST" }, 400);
    const token = req.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1];
    if (!token) return reply({ error: "AUTH_REQUIRED" }, 401);
    let kind;
    try {
      const raw = await req.text();
      if (raw.length > 128) throw Error();
      const x = JSON.parse(raw);
      if (!x || Object.keys(x).join(",") !== "kind" || !["seller", "agent"].includes(x.kind)) throw Error();
      kind = x.kind;
    } catch {
      return reply({ error: "INVALID_REQUEST" }, 400);
    }
    try {
      const auth = await verifyIsolatedBuyer(token, config.publicKey, transport);
      const r = await transport("https://crqqockaetgacddxkqpb.supabase.co/rest/v1/rpc/txv_isolated_submit_partner", { method: "POST", headers: { apikey: config.serviceKey, Authorization: "Bearer " + config.serviceKey, "Content-Type": "application/json" }, body: JSON.stringify({ p_auth_user: auth, p_kind: kind }), redirect: "error", signal: AbortSignal.timeout(1e4) });
      if (!r.ok) throw Error("RPC_FAILED");
      const created = await r.json();
      if (typeof created !== "boolean") throw Error("INVALID_RESPONSE");
      return reply({ created }, 200);
    } catch (e) {
      return reply({ error: "APPLICATION_UNAVAILABLE" }, 503);
    }
  };
}

// payment-draft/isolated-member-router.ts
function isolatedMemberRouter(env, transport = fetch) {
  const unavailable = () => Response.json({ error: "ISOLATED_DISABLED" }, { status: 503, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  return async (req) => {
    if (env("TXV_ISOLATED_ENABLED") !== "true") return unavailable();
    const origin2 = env("TXV_ISOLATED_ORIGIN");
    if (origin2 !== "https://cardora-git-draft-txv-real-auth-20261203-pokemon-treasure.vercel.app" || new URL(req.url).origin !== origin2) return unavailable();
    const config = { projectRef: env("TXV_ISOLATED_PROJECT") ?? "", publicKey: env("TXV_ISOLATED_PUBLIC_KEY") ?? "", serviceKey: env("TXV_ISOLATED_SERVICE_KEY") ?? "", enabled: true };
    const path = new URL(req.url).pathname;
    if (path === "/api/isolated/config") {
      if (req.method !== "GET") return Response.json({ error: "METHOD_NOT_ALLOWED" }, { status: 405, headers: { "Cache-Control": "no-store" } });
      if (config.projectRef !== "crqqockaetgacddxkqpb" || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publicKey) || !config.serviceKey || config.publicKey === config.serviceKey) return unavailable();
      return Response.json({ url: "https://crqqockaetgacddxkqpb.supabase.co", key: config.publicKey }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
    }
    if (req.method === "POST" && req.headers.get("Origin") !== origin2) return Response.json({ error: "ORIGIN_REJECTED" }, { status: 403, headers: { "Cache-Control": "no-store" } });
    try {
      if (path === "/api/isolated/member-dashboard") return await memberDashboardHandler(config, transport)(req);
      if (path === "/api/isolated/partner-application") return await partnerApplicationHandler(config, transport)(req);
      if (path === "/api/isolated/checkout") {
        if (env("TXV_ISOLATED_CHECKOUT_ENABLED") !== "true") return unavailable();
        return await isolatedCheckoutHandler({ ...config, restrictedKey: env("TXV_ISOLATED_STRIPE_KEY") ?? "" }, transport)(req);
      }
      return Response.json({ error: "NOT_FOUND" }, { status: 404, headers: { "Cache-Control": "no-store" } });
    } catch {
      return unavailable();
    }
  };
}

// payment-draft/isolated-vercel-entry.ts
var handler = isolatedMemberRouter((name) => process.env[name]);
var isolated_vercel_entry_default = {
  fetch(request) {
    if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "draft/txv-real-auth-20261203") {
      return Response.json({ error: "NOT_FOUND" }, { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    return handler(request);
  }
};

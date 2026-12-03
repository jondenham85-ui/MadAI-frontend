import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { validateShopifyIdToken, isShopifyInvalidIdTokenStatus } from "./shopify-auth.js";
import { cjQuery, makeCjTransport, sourceCjProducts } from "./cj-sourcing.js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
// Public Shopify app client ID. The client secret remains in Supabase Vault.
const SHOPIFY_KEY = "7b4d17e22675f2f9c7fb167bd0b955ab";
// Supabase Vault is the single source of truth for the Shopify app secret.
// Do not prefer SHOPIFY_API_SECRET from the function environment: a stale
// deployment variable would silently override the secret saved by the owner.
let SHOPIFY_SECRET = "";
async function loadShopifySecret() {
  if (SHOPIFY_SECRET) return SHOPIFY_SECRET;
  const { data, error } = await db.rpc("madsi_get_shopify_client_secret");
  if (error || typeof data !== "string" || data.trim().length < 16) {
    throw new Error("SHOPIFY_SECRET_LOOKUP");
  }
  SHOPIFY_SECRET = data.trim();
  return SHOPIFY_SECRET;
}
const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const SITE = "https://www.madmadisonai.com";
const CALLBACK = SUPABASE_URL + "/functions/v1/madsi-shopify/callback";
const API_VERSION = "2026-10";
const DEFAULT_SHOP = "uunwqe-eu.myshopify.com";
const SCOPES = ["write_locations","write_inventory","write_files","write_products","read_apps","write_returns","write_merchant_managed_fulfillment_orders","write_validations","write_metaobjects","write_markets","read_reports","write_publications","write_orders","write_themes","write_checkouts","write_price_rules","write_theme_agent.access","read_companies","write_customers","read_legal_policies","write_shipping","write_digital_products_product","write_order_edits","read_rollouts","write_discounts","write_online_store_navigation","write_marketing_events","read_all_orders","write_fulfillments","write_metaobject_definitions","read_analytics","write_translations","write_locales","write_collective.access","write_checkout_branding_settings","write_draft_orders","write_content","read_locations","read_inventory","read_files","read_products","read_returns","read_merchant_managed_fulfillment_orders","read_validations","read_metaobjects","read_markets","read_publications","read_orders","read_themes","read_checkouts","read_price_rules","read_customers","read_shipping","read_order_edits","read_discounts","read_online_store_navigation","read_marketing_events","read_fulfillments","read_metaobject_definitions","read_translations","read_locales","read_collective.access","read_checkout_branding_settings","read_draft_orders","read_content"];
let cjScanRunning = false;

const headers = (origin: string | null) => ({
  "content-type": "application/json",
  "cache-control": "no-store",
  "access-control-allow-origin": origin && [SITE, "https://madmadisonai.com"].includes(origin) ? origin : SITE,
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info, x-shopify-id-token",
  "access-control-expose-headers": "X-Shopify-Retry-Invalid-Session-Request",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "vary": "Origin",
});
const json = (req: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: headers(req.headers.get("origin")) });
const redirect = (url: string) => new Response(null, { status: 302, headers: { location: url, "cache-control": "no-store" } });
const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
};
const randomHex = (bytes = 32) => [...crypto.getRandomValues(new Uint8Array(bytes))].map(x => x.toString(16).padStart(2, "0")).join("");
function safeShop(value: string) {
  const shop = value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop)) throw new Error("SHOP");
  return shop;
}
async function requireOwner(req: Request) {
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) throw new Error("AUTH");
  const { data, error } = await db.auth.getUser(auth.slice(7));
  if (error || !data.user) throw new Error("AUTH");
  const { data: profile, error: profileError } = await db.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  if (profileError || !["OWNER", "ADMIN"].includes(profile?.role || "")) throw new Error("OWNER");
  return data.user.id;
}
async function validHmac(params: URLSearchParams) {
  if (!SHOPIFY_SECRET) return false;
  const hmac = params.get("hmac") || "";
  if (!/^[a-f0-9]{64}$/i.test(hmac)) return false;
  const message = [...params.entries()].filter(([key]) => key !== "hmac" && key !== "signature")
    .sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("&");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SHOPIFY_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
  const actual = [...signature].map(x => x.toString(16).padStart(2, "0")).join("");
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= actual.charCodeAt(i) ^ hmac.toLowerCase().charCodeAt(i);
  return diff === 0;
}
async function shopifyGraphql(shop: string, token: string, query: string, variables: Record<string, unknown> = {}) {
  const response = await fetch(`https://${shop}/admin/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-shopify-access-token": token },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.errors?.length) throw new Error("SHOPIFY_API");
  return payload?.data;
}

async function getShopifyConnection(ownerId: string) {
  const { data, error } = await db.from("madsi_shopify_connections")
    .select("id,shop_domain,shop_name,access_token,refresh_token,access_token_expires_at,refresh_token_expires_at,granted_scopes,status")
    .eq("owner_user_id", ownerId).maybeSingle();
  if (error) throw new Error("SHOPIFY_CONNECTION_LOOKUP");
  if (!data || data.status !== "connected") return null;
  const accessExpiry = data.access_token_expires_at ? Date.parse(data.access_token_expires_at) : Number.POSITIVE_INFINITY;
  if (accessExpiry > Date.now() + 5 * 60 * 1000) return data;
  const refreshExpiry = data.refresh_token_expires_at ? Date.parse(data.refresh_token_expires_at) : 0;
  if (!data.refresh_token || refreshExpiry <= Date.now()) return null;

  const body = new URLSearchParams({
    client_id: SHOPIFY_KEY,
    client_secret: SHOPIFY_SECRET,
    grant_type: "refresh_token",
    refresh_token: data.refresh_token,
  });
  const response = await fetch(`https://${data.shop_domain}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "accept": "application/json" },
    body,
    cache: "no-store",
  });
  const refreshed = await response.json().catch(() => null);
  if (!response.ok || typeof refreshed?.access_token !== "string" ||
      typeof refreshed?.refresh_token !== "string" ||
      !Number.isFinite(refreshed?.expires_in) ||
      !Number.isFinite(refreshed?.refresh_token_expires_in)) {
    if (response.status === 401 || response.status === 400) {
      await db.from("madsi_shopify_connections").update({ status: "reauthorization_required", updated_at: new Date().toISOString() }).eq("id", data.id);
      return null;
    }
    throw new Error("SHOPIFY_TOKEN_REFRESH_TEMPORARY");
  }

  const now = Date.now();
  const { data: saved, error: saveError } = await db.from("madsi_shopify_connections").update({
    access_token: refreshed.access_token,
    refresh_token: refreshed.refresh_token,
    access_token_expires_at: new Date(now + refreshed.expires_in * 1000).toISOString(),
    refresh_token_expires_at: new Date(now + refreshed.refresh_token_expires_in * 1000).toISOString(),
    granted_scopes: String(refreshed.scope || (data.granted_scopes || []).join(",")).split(",").map((s: string) => s.trim()).filter(Boolean),
    last_verified_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", data.id).select("id,shop_domain,shop_name,access_token,refresh_token,access_token_expires_at,refresh_token_expires_at,granted_scopes,status").single();
  if (saveError || !saved) throw new Error("SHOPIFY_TOKEN_REFRESH_SAVE");
  return saved;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: headers(req.headers.get("origin")) });
  const url = new URL(req.url);
  try {
    if (url.pathname.endsWith("/callback") && req.method === "GET") {
      await loadShopifySecret();
      const params = url.searchParams;
      const shop = safeShop(params.get("shop") || "");
      const state = params.get("state") || "";
      if (!await validHmac(params) || !/^[a-f0-9]{64}$/.test(state)) return redirect(SITE + "/business?shopify=authorization_invalid");
      const stateHash = await sha256(state);
      const { data: pending, error: stateError } = await db.from("madsi_shopify_oauth_states").select("owner_user_id,expires_at").eq("state_hash", stateHash).maybeSingle();
      if (stateError || !pending || Date.parse(pending.expires_at) <= Date.now()) return redirect(SITE + "/business?shopify=authorization_expired");
      await db.from("madsi_shopify_oauth_states").delete().eq("state_hash", stateHash);
      const code = params.get("code") || "";
      if (!code || code.length > 4096) return redirect(SITE + "/business?shopify=authorization_invalid");
      const { data: existing, error: existingError } = await db.from("madsi_shopify_connections").select("owner_user_id").eq("shop_domain", shop).maybeSingle();
      if (existingError || (existing && existing.owner_user_id !== pending.owner_user_id)) return redirect(SITE + "/business?shopify=store_already_linked");
      const exchange = await fetch("https://" + shop + "/admin/oauth/access_token", {
        method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "accept": "application/json" },
        body: new URLSearchParams({ client_id: SHOPIFY_KEY, client_secret: SHOPIFY_SECRET, code, expiring: "1" }), cache: "no-store",
      });
      const token = await exchange.json().catch(() => null);
      if (!exchange.ok || typeof token?.access_token !== "string" || typeof token?.refresh_token !== "string" ||
          !Number.isFinite(token?.expires_in) || !Number.isFinite(token?.refresh_token_expires_in)) return redirect(SITE + "/business?shopify=token_exchange_failed");
      const shopData = await shopifyGraphql(shop, token.access_token, "query { shop { name myshopifyDomain } }");
      if (shopData?.shop?.myshopifyDomain !== shop) return redirect(SITE + "/business?shopify=store_mismatch");
      const now = Date.now();
      const granted = String(token.scope || "").split(",").map((s: string) => s.trim()).filter(Boolean);
      const connectionValues = {
        owner_user_id: pending.owner_user_id, shop_domain: shop, shop_name: shopData.shop.name,
        access_token: token.access_token, refresh_token: token.refresh_token,
        access_token_expires_at: new Date(now + token.expires_in * 1000).toISOString(),
        refresh_token_expires_at: new Date(now + token.refresh_token_expires_in * 1000).toISOString(),
        granted_scopes: granted, api_version: API_VERSION, status: "connected",
        last_verified_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      };
      // Never use an upsert here: a second authorization could race the ownership
      // check and replace a connection created by another MADSI owner.
      if (existing) {
        const { data: saved, error: saveError } = await db.from("madsi_shopify_connections")
          .update(connectionValues).eq("shop_domain", shop).eq("owner_user_id", pending.owner_user_id)
          .select("id").maybeSingle();
        if (saveError) return redirect(SITE + "/business?shopify=save_failed");
        if (!saved) return redirect(SITE + "/business?shopify=store_already_linked");
      } else {
        const { error: saveError } = await db.from("madsi_shopify_connections").insert(connectionValues);
        if (saveError) return redirect(SITE + "/business?shopify=store_already_linked");
      }
      return redirect(SITE + "/business?shopify=connected");
    }
    if (req.method !== "GET" && req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
    const ownerId = await requireOwner(req);
    if (url.pathname.endsWith("/oauth/start") && req.method === "POST") {
      await loadShopifySecret();
      const input = await req.json().catch(() => ({}));
      const shop = safeShop(typeof input?.shop === "string" ? input.shop : DEFAULT_SHOP);
      const state = randomHex(32);
      const { error: stateError } = await db.from("madsi_shopify_oauth_states").insert({
        state_hash: await sha256(state), owner_user_id: ownerId, expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      });
      if (stateError) return json(req, { error: "Could not start secure Shopify authorization." }, 503);
      const authorize = new URL("https://" + shop + "/admin/oauth/authorize");
      authorize.search = new URLSearchParams({ client_id: SHOPIFY_KEY, scope: SCOPES.join(","), redirect_uri: CALLBACK, state }).toString();
      return json(req, { authorization_url: authorize.toString() });
    }
    if (url.pathname.endsWith("/supplier-scan") && req.method === "POST") {
      const input = await req.json().catch(() => null);
      const query = cjQuery(input?.mode, input?.zip);
      if (!query) return json(req, { error: "Select a sourcing mode and enter a five-digit U.S. ZIP code." }, 400);
      const token = Deno.env.get("CJ_ACCESS_TOKEN");
      if (!token) return json(req, { error: "CJ's catalog access is not configured in MADSI yet.", code: "CJ_SETUP_REQUIRED" }, 503);
      if (cjScanRunning) return json(req, { error: "A CJ scan is already running. Wait for it to finish." }, 429);
      cjScanRunning = true;
      try {
        return json(req, await sourceCjProducts(query, makeCjTransport(token)));
      } catch {
        return json(req, { error: "CJ could not complete the scan. Check catalog access or API points before trying again.", code: "CJ_SCAN_FAILED" }, 502);
      } finally {
        cjScanRunning = false;
      }
    }
    const credentialBody = req.method === "POST" ? await req.clone().json().catch(() => null) : null;
    const secret = credentialBody?.client_secret ?? credentialBody?.clientSecret ?? credentialBody?.app_client_secret ?? credentialBody?.appClientSecret ?? credentialBody?.shopify_app_client_secret ?? credentialBody?.shopifyAppClientSecret ?? credentialBody?.shopify_client_secret ?? credentialBody?.shopifyClientSecret ?? credentialBody?.secret ?? (credentialBody && typeof credentialBody === "object" ? Object.entries(credentialBody).find(([key, value]) => /secret/i.test(key) && typeof value === "string")?.[1] : undefined);
    if (req.method === "POST" && (url.pathname.endsWith("/credentials") || url.pathname.endsWith("/configure") || url.pathname.endsWith("/setup") || url.pathname.endsWith("/save-secret") || url.pathname.endsWith("/save-credentials") || typeof secret === "string")) {
      if (typeof secret !== "string" || secret.trim().length < 16 || secret.trim().length > 512) {
        return json(req, { error: "A valid Shopify app client secret is required." }, 400);
      }
      const { data, error } = await db.rpc("madsi_store_shopify_client_secret", { p_secret: secret.trim() });
      if (error || data !== true) return json(req, { error: "MADSI could not securely save the Shopify credentials." }, 503);
      SHOPIFY_SECRET = secret.trim();
      return json(req, { saved: true, message: "Shopify credentials saved securely." });
    }
    try { await loadShopifySecret(); } catch {
      return json(req, { error: "Shopify app client secret is not configured in secure storage.", code: "SHOPIFY_SETUP_REQUIRED" }, 503);
    }
    if (url.pathname.endsWith("/connect") && req.method === "POST") {
      if (!SHOPIFY_KEY || !SHOPIFY_SECRET) return json(req, { error: "Shopify app credentials are not configured in Supabase secrets.", code: "SHOPIFY_SETUP_REQUIRED" }, 503);
      const idToken = req.headers.get("x-shopify-id-token") || "";
      let session: { shop: string; subject: string };
      try {
        session = await validateShopifyIdToken(idToken, SHOPIFY_KEY, SHOPIFY_SECRET);
      } catch (error) {
        const reason = error instanceof Error ? error.message.split(":")[1] : "VALIDATION_FAILED";
        const safeReasons = new Set(["TOKEN_MISSING","INPUT_INVALID","JWT_FORMAT_INVALID","JWT_DECODE_FAILED","CLAIMS_INVALID","SHOP_CLAIMS_INVALID","SIGNATURE_INVALID"]);
        const diagnostic = safeReasons.has(reason) ? reason : "VALIDATION_FAILED";
        console.warn("MADSI Shopify session validation rejected request:", diagnostic);
        return new Response(JSON.stringify({ error: "Shopify Admin session validation failed.", code: "SHOPIFY_SESSION_INVALID", diagnostic }), {
          status: 401,
          headers: { ...headers(req.headers.get("origin")), "x-shopify-retry-invalid-session-request": "1" },
        });
      }
      const shop = safeShop(session.shop);
      const { data: existing, error: existingError } = await db.from("madsi_shopify_connections")
        .select("owner_user_id").eq("shop_domain", shop).maybeSingle();
      if (existingError) return json(req, { error: "Could not verify the existing store owner." }, 503);
      if (existing && existing.owner_user_id !== ownerId) {
        return json(req, { error: "This Shopify store is already linked to a different MADSI owner. No account association was changed.", code: "SHOPIFY_STORE_OWNED" }, 409);
      }
      const exchange = await fetch(`https://${shop}/admin/oauth/access_token`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", "accept": "application/json" },
        body: new URLSearchParams({
          client_id: SHOPIFY_KEY,
          client_secret: SHOPIFY_SECRET,
          grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
          subject_token: idToken,
          subject_token_type: "urn:ietf:params:oauth:token-type:id_token",
          requested_token_type: "urn:shopify:params:oauth:token-type:offline-access-token",
          expiring: "1",
        }),
        cache: "no-store",
      });
      const token = await exchange.json().catch(() => null);
      // Shopify returns 400 for an expired/invalid short-lived ID token.
      // Signal App Bridge to mint a fresh token and retry this request once.
      if (isShopifyInvalidIdTokenStatus(exchange.status)) {
        return new Response(JSON.stringify({
          error: "The Shopify session token expired. Refreshing the session; retry the connection.",
          code: "SHOPIFY_SESSION_RETRY",
        }), {
          status: 401,
          headers: {
            ...headers(req.headers.get("origin")),
            "X-Shopify-Retry-Invalid-Session-Request": "1",
          },
        });
      }
      if (!exchange.ok || typeof token?.access_token !== "string" ||
          typeof token?.refresh_token !== "string" ||
          !Number.isFinite(token?.expires_in) ||
          !Number.isFinite(token?.refresh_token_expires_in)) {
        return json(req, { error: "Shopify could not issue an expiring offline access token. Check the app credentials and configured scopes, then retry.", code: "SHOPIFY_TOKEN_EXCHANGE_FAILED" }, 502);
      }
      const shopData = await shopifyGraphql(shop, token.access_token, "query { shop { name myshopifyDomain } }");
      if (shopData?.shop?.myshopifyDomain !== shop) {
        return json(req, { error: "Shopify returned a different store identity. No connection was saved.", code: "SHOPIFY_STORE_MISMATCH" }, 403);
      }
      const granted = String(token.scope || "").split(",").map((s: string) => s.trim()).filter(Boolean);
      const now = Date.now();
      const { error: saveError } = await db.from("madsi_shopify_connections").upsert({
        owner_user_id: ownerId,
        shop_domain: shop,
        shop_name: shopData.shop.name,
        access_token: token.access_token,
        refresh_token: token.refresh_token,
        access_token_expires_at: new Date(now + token.expires_in * 1000).toISOString(),
        refresh_token_expires_at: new Date(now + token.refresh_token_expires_in * 1000).toISOString(),
        granted_scopes: granted,
        api_version: API_VERSION,
        status: "connected",
        last_verified_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }, { onConflict: "shop_domain" });
      if (saveError) return json(req, { error: "Shopify authenticated, but MADSI could not safely save the connection." }, 503);
      return json(req, {
        connected: true,
        shop_domain: shop,
        shop_name: shopData.shop.name,
        granted_scopes: granted,
        access_token_expires_at: new Date(now + token.expires_in * 1000).toISOString(),
      });
    }
    if (url.pathname.endsWith("/status") && req.method === "GET") {
      let data;
      try { data = await getShopifyConnection(ownerId); }
      catch { return json(req, { error: "Shopify token refresh is temporarily unavailable. Your stored connection was not discarded.", code: "SHOPIFY_REFRESH_TEMPORARY" }, 503); }
      if (!data) return json(req, { connected: false, connection: null, status: "reauthorization_required" });
      const connection = {
        shop_domain: data.shop_domain, shop_name: data.shop_name, granted_scopes: data.granted_scopes,
        status: data.status, last_verified_at: new Date().toISOString(),
        access_token_expires_at: data.access_token_expires_at,
      };
      return json(req, { connected: true, connection });
    }
    if (url.pathname.endsWith("/products") && req.method === "GET") {
      let connection;
      try { connection = await getShopifyConnection(ownerId); }
      catch { return json(req, { error: "Shopify token refresh is temporarily unavailable.", code: "SHOPIFY_REFRESH_TEMPORARY" }, 503); }
      if (!connection) return json(req, { error: "Reopen MADSi inside Shopify Admin to renew its secure connection.", code: "SHOPIFY_REAUTH_REQUIRED" }, 409);
      const data = await shopifyGraphql(connection.shop_domain, connection.access_token, `query { products(first: 50, sortKey: UPDATED_AT, reverse: true) { nodes { id title handle status vendor totalInventory featuredImage { url altText } variants(first: 10) { nodes { id title price inventoryQuantity inventoryItem { tracked inventoryLevels(first: 10) { nodes { location { name isActive fulfillsOnlineOrders } quantities(names: ["available"]) { name quantity } } } } } } } } } `);
      return json(req, { products: data?.products?.nodes || [] });
    }
    if (url.pathname.endsWith("/products") && req.method === "POST") {
      const body = await req.json().catch(() => null);
      if (!body || typeof body.title !== "string" || !body.title.trim()) {
        return json(req, { error: "A product title is required." }, 400);
      }
      const title = body.title.trim().slice(0, 255);
      const descriptionHtml = typeof body.descriptionHtml === "string" ? body.descriptionHtml.slice(0, 10000) : "";
      const vendor = typeof body.vendor === "string" ? body.vendor.trim().slice(0, 255) : "";
      const productType = typeof body.productType === "string" ? body.productType.trim().slice(0, 255) : "";
      const tags = Array.isArray(body.tags)
        ? body.tags.filter((tag: unknown): tag is string => typeof tag === "string").map((tag: string) => tag.trim()).filter(Boolean).slice(0, 20)
        : [];
      let connection;
      try { connection = await getShopifyConnection(ownerId); }
      catch { return json(req, { error: "Shopify token refresh is temporarily unavailable.", code: "SHOPIFY_REFRESH_TEMPORARY" }, 503); }
      if (!connection) return json(req, { error: "Reopen MADSi inside Shopify Admin to renew its secure connection.", code: "SHOPIFY_REAUTH_REQUIRED" }, 409);
      if (!Array.isArray(connection.granted_scopes) || !connection.granted_scopes.includes("write_products")) {
        return json(req, { error: "MADSI needs Shopify write_products permission. Update the existing MADSi app's scopes and reauthorize it once.", code: "SHOPIFY_WRITE_SCOPE_REQUIRED" }, 403);
      }
      const mutation = `mutation CreateMadsiDraft($input: ProductCreateInput!) {
        productCreate(product: $input) {
          product { id title status }
          userErrors { field message }
        }
      }`;
      const result = await shopifyGraphql(connection.shop_domain, connection.access_token, mutation, {
        input: { title, descriptionHtml, vendor, productType, tags, status: "DRAFT" }
      });
      const created = result?.productCreate;
      if (created?.userErrors?.length) {
        return json(req, { error: "Shopify rejected the draft product.", details: created.userErrors }, 422);
      }
      if (!created?.product?.id || created.product.status !== "DRAFT") {
        return json(req, { error: "Shopify did not confirm creation of an unpublished draft." }, 502);
      }
      return json(req, { created: true, product: created.product, published: false }, 201);
    }
    if (url.pathname.endsWith("/orders") && req.method === "GET") {
      let connection;
      try { connection = await getShopifyConnection(ownerId); }
      catch { return json(req, { error: "Shopify token refresh is temporarily unavailable.", code: "SHOPIFY_REFRESH_TEMPORARY" }, 503); }
      if (!connection) return json(req, { error: "Reopen MADSi inside Shopify Admin to renew its secure connection.", code: "SHOPIFY_REAUTH_REQUIRED" }, 409);
      const data = await shopifyGraphql(connection.shop_domain, connection.access_token, `query { orders(first: 25, sortKey: CREATED_AT, reverse: true) { nodes { id name createdAt displayFinancialStatus displayFulfillmentStatus totalPriceSet { shopMoney { amount currencyCode } } } } }`);
      return json(req, { orders: data?.orders?.nodes || [] });
    }
    if (url.pathname.endsWith("/locations") && req.method === "GET") {
      let connection;
      try { connection = await getShopifyConnection(ownerId); }
      catch { return json(req, { error: "Shopify token refresh is temporarily unavailable.", code: "SHOPIFY_REFRESH_TEMPORARY" }, 503); }
      if (!connection) return json(req, { error: "The Shopify connection needs renewal.", code: "SHOPIFY_REAUTH_REQUIRED" }, 409);
      if (!Array.isArray(connection.granted_scopes) || !connection.granted_scopes.includes("read_locations")) {
        return json(req, { error: "MADSI does not have Shopify read_locations permission.", code: "SHOPIFY_READ_SCOPE_REQUIRED" }, 403);
      }
      const data = await shopifyGraphql(connection.shop_domain, connection.access_token,
        `query { locations(first: 50) { nodes { id name isActive fulfillsOnlineOrders shipsInventory } } }`);
      return json(req, { locations: data?.locations?.nodes || [] });
    }
    if (url.pathname.endsWith("/fulfillment-orders") && req.method === "GET") {
      let connection;
      try { connection = await getShopifyConnection(ownerId); }
      catch { return json(req, { error: "Shopify token refresh is temporarily unavailable.", code: "SHOPIFY_REFRESH_TEMPORARY" }, 503); }
      if (!connection) return json(req, { error: "The Shopify connection needs renewal.", code: "SHOPIFY_REAUTH_REQUIRED" }, 409);
      const fulfillmentScopes = ["read_merchant_managed_fulfillment_orders", "read_assigned_fulfillment_orders", "read_third_party_fulfillment_orders"];
      if (!Array.isArray(connection.granted_scopes) || !fulfillmentScopes.some(scope => connection.granted_scopes.includes(scope))) {
        return json(req, { error: "MADSI does not have a Shopify fulfillment read permission.", code: "SHOPIFY_READ_SCOPE_REQUIRED" }, 403);
      }
      const data = await shopifyGraphql(connection.shop_domain, connection.access_token,
        `query { fulfillmentOrders(first: 50, includeClosed: false) { nodes { id status requestStatus assignedLocation { location { id name } } lineItems(first: 20) { nodes { id totalQuantity remainingQuantity lineItem { title sku } } } } } }`);
      return json(req, { fulfillmentOrders: data?.fulfillmentOrders?.nodes || [] });
    }
    return json(req, { error: "Not found" }, 404);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = message === "AUTH" ? 401 : message === "OWNER" ? 403 : message === "SHOP" ? 400 : 500;
    return json(req, { error: message === "AUTH" ? "Sign in required." : message === "OWNER" ? "Owner access required." : message === "SHOP" ? "Invalid Shopify shop domain." : "Shopify request could not be completed." }, status);
  }
});

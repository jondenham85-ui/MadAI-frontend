const decodePart = (value) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")));
};

export function isShopifyInvalidIdTokenStatus(status) {
  return status === 400;
}

// Shopify is the cryptographic authority for embedded-app ID tokens.
// We only parse claims needed to select the shop endpoint and reject malformed,
// expired, wrong-audience, or wrong-store tokens before sending them.
// The original signed token is exchanged unchanged; Shopify validates its
// signature before issuing an access token. No connection is saved beforehand.
export async function validateShopifyIdToken(token, clientId, _clientSecret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (typeof token !== "string" || !token.trim()) {
    throw new Error("INVALID_SHOPIFY_SESSION:TOKEN_MISSING");
  }
  if (token.length > 12000 || !clientId) {
    throw new Error("INVALID_SHOPIFY_SESSION:INPUT_INVALID");
  }
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some(part => !part)) {
    throw new Error("INVALID_SHOPIFY_SESSION:JWT_FORMAT_INVALID");
  }

  let header, claims;
  try {
    header = decodePart(parts[0]);
    claims = decodePart(parts[1]);
  } catch {
    throw new Error("INVALID_SHOPIFY_SESSION:JWT_DECODE_FAILED");
  }

  if (header?.alg !== "HS256" || typeof claims?.aud !== "string" ||
      claims.aud !== clientId || !Number.isFinite(claims.exp) ||
      !Number.isFinite(claims.nbf) || claims.exp <= nowSeconds ||
      claims.nbf > nowSeconds || !Number.isFinite(claims.iat) ||
      claims.iat > nowSeconds + 60 || typeof claims.sub !== "string" ||
      !claims.sub) {
    throw new Error("INVALID_SHOPIFY_SESSION:CLAIMS_INVALID");
  }

  let dest, issuer;
  try {
    dest = new URL(typeof claims.dest === "string" ? claims.dest : "");
    issuer = new URL(typeof claims.iss === "string" ? claims.iss : "");
  } catch {
    throw new Error("INVALID_SHOPIFY_SESSION:SHOP_CLAIMS_INVALID");
  }
  const shop = dest.hostname.toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]*\\.myshopify\\.com$/.test(shop) ||
      dest.protocol !== "https:" || issuer.protocol !== "https:" ||
      issuer.hostname.toLowerCase() !== shop ||
      !/^\\/admin\\/?$/.test(issuer.pathname) ||
      (dest.pathname !== "/" && dest.pathname !== "")) {
    throw new Error("INVALID_SHOPIFY_SESSION:SHOP_CLAIMS_INVALID");
  }

  return { shop, subject: claims.sub };
}

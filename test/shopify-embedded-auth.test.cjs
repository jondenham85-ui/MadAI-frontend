const test = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');

const CLIENT_ID = 'madsi-test-client-id';
const CLIENT_SECRET = 'madsi-test-client-secret';
const NOW = 1_800_000_000;

function b64url(value) {
  return Buffer.from(value).toString('base64url');
}

async function makeToken(overrides = {}, secret = CLIENT_SECRET) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({
    aud: CLIENT_ID,
    dest: 'https://example-store.myshopify.com',
    iss: 'https://example-store.myshopify.com/admin',
    sub: '123456789',
    iat: NOW - 10,
    nbf: NOW - 10,
    exp: NOW + 50,
    ...overrides,
  }));
  const data = header + '.' + claims;
  const key = await webcrypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await webcrypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return data + '.' + Buffer.from(signature).toString('base64url');
}

test('accepts a correctly signed embedded Shopify ID token', async () => {
  const { validateShopifyIdToken } = await import('../supabase/functions/madsi-shopify/shopify-auth.js');
  const token = await makeToken();
  assert.deepEqual(await validateShopifyIdToken(token, CLIENT_ID, CLIENT_SECRET, NOW), {
    shop: 'example-store.myshopify.com',
    subject: '123456789',
  });
});

test('rejects an expired Shopify ID token', async () => {
  const { validateShopifyIdToken } = await import('../supabase/functions/madsi-shopify/shopify-auth.js');
  const token = await makeToken({ exp: NOW - 1 });
  await assert.rejects(() => validateShopifyIdToken(token, CLIENT_ID, CLIENT_SECRET, NOW), /INVALID_SHOPIFY_SESSION/);
});

test('rejects a token issued for a different app client ID', async () => {
  const { validateShopifyIdToken } = await import('../supabase/functions/madsi-shopify/shopify-auth.js');
  const token = await makeToken({ aud: 'another-app' });
  await assert.rejects(() => validateShopifyIdToken(token, CLIENT_ID, CLIENT_SECRET, NOW), /INVALID_SHOPIFY_SESSION/);
});

test('rejects a token with a mismatched issuer and destination store', async () => {
  const { validateShopifyIdToken } = await import('../supabase/functions/madsi-shopify/shopify-auth.js');
  const token = await makeToken({ iss: 'https://other-store.myshopify.com/admin' });
  await assert.rejects(() => validateShopifyIdToken(token, CLIENT_ID, CLIENT_SECRET, NOW), /INVALID_SHOPIFY_SESSION/);
});

test('rejects a token signed with a different client secret', async () => {
  const { validateShopifyIdToken } = await import('../supabase/functions/madsi-shopify/shopify-auth.js');
  const token = await makeToken({}, 'not-the-real-secret');
  await assert.rejects(() => validateShopifyIdToken(token, CLIENT_ID, CLIENT_SECRET, NOW), /INVALID_SHOPIFY_SESSION/);
});

test('classifies Shopify HTTP 400 as a retryable expired ID token', async () => {
  const { isShopifyInvalidIdTokenStatus } = await import('../supabase/functions/madsi-shopify/shopify-auth.js');
  assert.equal(isShopifyInvalidIdTokenStatus(400), true);
});

test('does not retry non-400 Shopify token exchange failures', async () => {
  const { isShopifyInvalidIdTokenStatus } = await import('../supabase/functions/madsi-shopify/shopify-auth.js');
  assert.equal(isShopifyInvalidIdTokenStatus(401), false);
  assert.equal(isShopifyInvalidIdTokenStatus(403), false);
  assert.equal(isShopifyInvalidIdTokenStatus(500), false);
});

test('retries a stale browser session once with a newly requested Shopify token', async () => {
  const { connectWithShopifySession } = await import('../lib/shopify-embedded.mjs');
  let minted = 0;
  const sent = [];
  const bridge = { idToken: async () => `token-${++minted}` };
  const result = await connectWithShopifySession(bridge, async token => {
    sent.push(token);
    if (sent.length === 1) throw Object.assign(new Error('Expired'), { retryShopifySession: true });
    return { connected: true };
  });
  assert.deepEqual(sent, ['token-1', 'token-2']);
  assert.deepEqual(result, { connected: true });
});

test('does not retry owner errors or loop when both Shopify sessions fail', async () => {
  const { connectWithShopifySession } = await import('../lib/shopify-embedded.mjs');
  for (const retryShopifySession of [false, true]) {
    let minted = 0;
    const error = Object.assign(new Error('Rejected'), { retryShopifySession });
    await assert.rejects(connectWithShopifySession({ idToken: async () => String(++minted) }, async () => {
      throw error;
    }), e => e === error);
    assert.equal(minted, retryShopifySession ? 2 : 1);
  }
});

test('returns to embedded Business Center after sign-in without forwarding auth material', async () => {
  const { businessLoginUrl } = await import('../lib/shopify-embedded.mjs');
  const url = businessLoginUrl('?embedded=1&host=abc&shop=example-store.myshopify.com&id_token=private&hmac=private', true);
  assert.equal(new URL(url, 'https://app.example').searchParams.get('next'),
    '/business?shop=example-store.myshopify.com&host=abc&embedded=1');
  assert.equal(businessLoginUrl('?host=untrusted', false), '/login?next=%2Fbusiness');
});

test('loads App Bridge once, with Shopify configuration already in the document head', async () => {
  const { loadAppBridge } = await import('../lib/shopify-embedded.mjs');
  const shopify = { idToken: async () => 'test-token' };
  const doc = {
    createElement: tag => ({ tag, remove() {} }),
    head: {
      append(key, config, script) {
        assert.deepEqual([key.tag, key.name, key.content], ['meta', 'shopify-api-key', CLIENT_ID]);
        assert.deepEqual([config.tag, config.name, config.content], ['meta', 'shopify-disabled-features', 'fetch']);
        assert.match(script.src, /^https:\/\/cdn\.shopify\.com\//);
        queueMicrotask(() => script.onload());
      },
    },
  };
  const loading = loadAppBridge(CLIENT_ID, doc, { shopify });
  assert.equal(loadAppBridge(CLIENT_ID, doc, { shopify }), loading);
  assert.equal(await loading, shopify);
});

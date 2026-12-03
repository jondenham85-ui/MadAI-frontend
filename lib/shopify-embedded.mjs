let bridgePromise;

export function businessLoginUrl(search, embedded) {
  const context = new URLSearchParams();
  if (embedded) {
    const params = new URLSearchParams(search);
    for (const key of ['shop', 'host', 'embedded', 'locale']) {
      const value = params.get(key);
      if (value) context.set(key, value);
    }
  }
  const next = context.size ? `/business?${context}` : '/business';
  return `/login?${new URLSearchParams({ next })}`;
}

function waitForBridge(win, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const check = () => {
      if (typeof win.shopify?.idToken === 'function') {
        resolve(win.shopify);
        return;
      }
      if (Date.now() - started >= timeoutMs) {
        reject(new Error('Shopify App Bridge did not initialize its session-token API. Confirm this page is open inside Shopify Admin and that the App Bridge CDN script loaded after the Shopify API-key meta tag.'));
        return;
      }
      setTimeout(check, 100);
    };
    check();
  });
}

export function loadAppBridge(apiKey, doc, win) {
  if (bridgePromise) return bridgePromise;
  bridgePromise = (async () => {
    if (!apiKey || !apiKey.trim()) {
      throw new Error('MADSI is missing its Shopify app client ID. Configure NEXT_PUBLIC_SHOPIFY_API_KEY in the live madai deployment.');
    }

    // App Bridge v4 must be loaded by the initial HTML document after the
    // API-key meta tag. Injecting the CDN script after hydration can fire its
    // load event without initializing the embedded session-token API.
    const key = doc.querySelector('meta[name="shopify-api-key"]');
    if (!key || key.content.trim() !== apiKey.trim()) {
      throw new Error('MADSI Shopify app client ID is missing or does not match the initial document head configuration.');
    }

    try {
      return await waitForBridge(win);
    } catch (error) {
      bridgePromise = undefined;
      throw error;
    }
  })();
  return bridgePromise;
}

export async function connectWithShopifySession(bridge, send) {
  for (let attempt = 0; ; attempt++) {
    const token = await bridge.idToken();
    if (typeof token !== 'string' || token.split('.').length !== 3 || token.length > 12000) {
      throw new Error('Shopify App Bridge did not provide a valid session token. The Admin webview is not supplying its signed session proof, so MADSI stopped before contacting the connection service.');
    }
    try {
      return await send(token);
    } catch (error) {
      if (attempt !== 0 || !error?.retryShopifySession) throw error;
    }
  }
}

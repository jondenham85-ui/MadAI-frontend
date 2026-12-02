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
        reject(new Error('Shopify App Bridge loaded, but its session-token API did not become available within 15 seconds. The connection was not attempted; check the embedded app client ID and App Bridge configuration.'));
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
    if (typeof win.shopify?.idToken === 'function') return win.shopify;

    // App Bridge v4 reads this meta tag before its CDN script initializes.
    let key = doc.querySelector('meta[name="shopify-api-key"]');
    if (!key) {
      key = doc.createElement('meta');
      key.name = 'shopify-api-key';
      doc.head.append(key);
    }
    key.content = apiKey.trim();

    // MADSI sends its owner token and Shopify session token separately.
    let config = doc.querySelector('meta[name="shopify-disabled-features"]');
    if (!config) {
      config = doc.createElement('meta');
      config.name = 'shopify-disabled-features';
      doc.head.append(config);
    }
    config.content = 'fetch';

    let script = doc.querySelector('script[data-madsi-app-bridge="true"]');
    const needsInsert = !script;
    if (!script) {
      script = doc.createElement('script');
      script.src = 'https://cdn.shopify.com/shopifycloud/app-bridge.js';
      script.async = true;
      script.dataset.madsiAppBridge = 'true';
    }

    try {
      await new Promise((resolve, reject) => {
        if (script.dataset.loaded === 'true') return resolve();
        const timer = setTimeout(() => {
          script.remove();
          reject(new Error('Timed out loading Shopify App Bridge from Shopify CDN. The embedded browser may be blocking cdn.shopify.com.'));
        }, 12000);
        const cleanup = () => {
          clearTimeout(timer);
          script.removeEventListener('load', onLoad);
          script.removeEventListener('error', onError);
        };
        const onLoad = () => {
          cleanup();
          script.dataset.loaded = 'true';
          resolve();
        };
        const onError = () => {
          cleanup();
          script.remove();
          reject(new Error('The Shopify App Bridge script could not be downloaded from cdn.shopify.com. The embedded browser or content-security policy may be blocking it.'));
        };
        script.addEventListener('load', onLoad, { once: true });
        script.addEventListener('error', onError, { once: true });
        // Register listeners before insertion so a fast CDN response cannot be missed.
        if (needsInsert) doc.head.append(script);
      });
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
    try {
      return await send(token);
    } catch (error) {
      if (attempt !== 0 || !error?.retryShopifySession) throw error;
    }
  }
}

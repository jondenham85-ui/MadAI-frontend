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

export function loadAppBridge(apiKey, doc, win) {
  if (bridgePromise) return bridgePromise;
  bridgePromise = new Promise((resolve, reject) => {
    const meta = (name, content) => {
      const tag = doc.createElement('meta');
      tag.name = name;
      tag.content = content;
      return tag;
    };
    const key = meta('shopify-api-key', apiKey);
    // MADSI explicitly sends its owner token and the Shopify token separately.
    const config = meta('shopify-disabled-features', 'fetch');
    const script = doc.createElement('script');
    script.src = 'https://cdn.shopify.com/shopifycloud/app-bridge.js';
    const fail = () => {
      clearTimeout(timer);
      key.remove();
      config.remove();
      script.remove();
      reject(new Error('Shopify Admin authentication did not load. Reopen MADSi in Shopify Admin and try again.'));
    };
    const timer = setTimeout(fail, 10000);
    script.onload = () => {
      if (typeof win.shopify?.idToken !== 'function') return fail();
      clearTimeout(timer);
      resolve(win.shopify);
    };
    script.onerror = fail;
    doc.head.append(key, config, script);
  }).catch(error => {
    bridgePromise = undefined;
    throw error;
  });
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

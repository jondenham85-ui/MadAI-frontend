export type ShopifyBridge = { idToken: () => Promise<string> };
export function businessLoginUrl(search: string, embedded: boolean): string;
export function loadAppBridge(apiKey: string, doc: Document, win: Window & { shopify?: ShopifyBridge }): Promise<ShopifyBridge>;
export function connectWithShopifySession<T>(bridge: ShopifyBridge, send: (token: string) => Promise<T>): Promise<T>;

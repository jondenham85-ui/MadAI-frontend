const CJ = 'https://developers.cjdropshipping.com/api2.0/v1';
const DAY = 86_400_000;
const ZIP = /^\d{5}$/;
const ID = /^[a-z0-9-]{1,40}$/i;
const HOLIDAY = /\b(?:christmas|ornaments?|stockings?|gift[- ]wrap(?:ping)?|gift bags?)\b/i;
const CAUTION = /\b(?:battery|batteries|electric|heated|lights?|candle|food|cosmetic|supplement|baby|infant|toy|replica|personalized|customized|customised)\b/i;
const CATALOG = { holiday: 'christmas', trending: '' };

const array = value => Array.isArray(value) ? value : [];
const usd = value => {
  if (!/^\d{1,5}(?:\.\d{1,2})?$/.test(String(value))) return null;
  return Math.round(Number(value) * 100);
};
const whole = value => /^\d{1,8}$/.test(String(value)) ? Number(value) : 0;
const clean = (value, max = 180) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let queue = Promise.resolve();
let nextCall = 0;

function limited(fn) {
  const task = queue.then(async () => {
    await pause(Math.max(0, nextCall - Date.now()));
    nextCall = Date.now() + 1100;
    return await fn();
  });
  queue = task.catch(() => {});
  return task;
}

export function cjQuery(mode, zip) {
  if (typeof mode !== 'string' || !Object.hasOwn(CATALOG, mode) || typeof zip !== 'string' || !ZIP.test(zip)) return null;
  return {
    mode, zip,
    params: { page: '1', size: '20', countryCode: 'US', verifiedWarehouse: '1',
      startWarehouseInventory: '10', isWarehouse: 'true',
      ...(mode === 'holiday' ? { keyWord: CATALOG.holiday } : { productFlag: '0' }) },
  };
}

export function selectCatalog(data, mode = 'trending') {
  const seen = new Set();
  return array(data?.content).flatMap(group => array(group?.productList))
    .flatMap(item => {
      const id = clean(item?.id, 41);
      const title = clean(item?.nameEn);
      if (!ID.test(id) || seen.has(id) || !title || CAUTION.test(title) ||
          (mode === 'holiday' && !HOLIDAY.test(title)) || whole(item?.isAd) ||
          (item?.saleStatus != null && String(item.saleStatus) !== '3') ||
          whole(item?.isPersonalized) || whole(item?.customization)) return [];
      seen.add(id);
      return [{ id, title, listedCount: whole(item.listedNum) }];
    }).slice(0, 2);
}

export function selectStockedVariant(variants, inventory) {
  const stockById = new Map(array(inventory?.variantInventories).flatMap(row => {
    if (typeof row?.vid !== 'string') return [];
    const stock = Math.max(0, ...array(row.inventory).filter(wh =>
      wh?.countryCode === 'US' && String(wh.verifiedWarehouse) === '1'
    ).map(wh => whole(wh.cjInventory)));
    return [[row.vid, stock]];
  }));
  return array(variants).flatMap(row => {
    const cost = usd(row?.variantSellPrice);
    const stock = stockById.get(row?.vid) || 0;
    const sku = clean(row?.variantSku, 80);
    if (typeof row?.vid !== 'string' || !ID.test(row.vid) || !sku || !cost || stock < 10) return [];
    return [{ vid: row.vid, sku, variant: clean(row.variantNameEn, 100), stock, cost }];
  }).sort((a,b) => a.cost - b.cost || b.stock - a.stock)[0];
}

export function selectQuote(quotes, cost, mode, now = new Date()) {
  const deadline = Date.UTC(now.getUTCFullYear(), 11, 25);
  if (!Number.isFinite(now.getTime())) return undefined;
  return array(quotes).flatMap(row => {
    const match = /^(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?(?:\s+(?:business )?days?)?$/i.exec(clean(row?.logisticAging));
    const transit = match ? Number(match[2] || match[1]) : 0;
    const shipping = usd(row?.logisticPrice);
    const method = clean(row?.logisticName, 100);
    // Convert business days conservatively and include another week of buffer.
    if (!transit || transit > 8 || shipping === null || !method ||
        (mode === 'holiday' && now.getTime() + (Math.ceil(transit * 7 / 5) + 7) * DAY >= deadline)) return [];
    const landed = shipping + cost;
    // At least 40% gross margin before fees, ads, returns, or tax.
    const price = Math.ceil((Math.ceil(landed / .60) + 1) / 100) * 100 - 1;
    return price <= 3999 ? [{ shipping, transit, method, landed, price }] : [];
  }).sort((a,b) => a.landed - b.landed || a.transit - b.transit)[0];
}

export function makeCjTransport(token) {
  return (path, query, body) => limited(async () => {
    const url = new URL(CJ + path);
    if (query) url.search = new URLSearchParams(query).toString();
    const response = await fetch(url, {
      method: body ? 'POST' : 'GET', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(7000),
      headers: { 'CJ-Access-Token': token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.code !== 200 || result.result === false || result.success === false || result.data == null) {
      throw new Error('CJ_REQUEST_FAILED');
    }
    return result.data;
  });
}

export async function sourceCjProducts(query, request, now = new Date()) {
  if (query.mode === 'holiday' && (now.getUTCMonth() < 10 || now.getTime() >= Date.UTC(now.getUTCFullYear(), 11, 25))) {
    return { candidates: [], inspected: 0, seasonClosed: true };
  }
  const picks = selectCatalog(await request('/product/listV2', query.params), query.mode);
  const candidates = [];
  for (const pick of picks) {
    const variants = await request('/product/variant/query', { pid: pick.id, countryCode: 'US' });
    const stock = await request('/product/stock/getInventoryByPid', { pid: pick.id });
    const variant = selectStockedVariant(variants, stock);
    if (!variant) continue;
    const quote = selectQuote(await request('/logistic/freightCalculate', null, {
      startCountryCode: 'US', endCountryCode: 'US', zip: query.zip, products: [{ vid: variant.vid, quantity: 1 }],
    }), variant.cost, query.mode, now);
    if (quote) candidates.push({ ...pick, ...variant, ...quote });
  }
  return { candidates, inspected: picks.length, seasonClosed: false, checkedAt: now.toISOString() };
}

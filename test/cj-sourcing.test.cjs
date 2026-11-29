const test = require('node:test');
const assert = require('node:assert/strict');
const moduleAsync = import('../supabase/functions/madsi-shopify/cj-sourcing.js');
const now = new Date('2026-11-29T12:00:00Z');
const variants = [{ vid: 'variant-1', variantSellPrice: '5.25', variantSku: 'CJ-TEST' }];
const stock = {
  variantInventories: [{ vid: 'variant-1', inventory: [
    { verifiedWarehouse: 1, countryCode: 'CN', cjInventory: 1000 },
    { verifiedWarehouse: 2, countryCode: 'US', cjInventory: 100 },
    { verifiedWarehouse: 1, countryCode: 'US', cjInventory: 12 },
  ] }],
};

test('sourcing takes only supported scan modes and a U.S. ZIP code', async () => {
  const { cjQuery } = await moduleAsync;
  for (const mode of [null, {}, 'toString', 'unknown']) assert.equal(cjQuery(mode, '01234'), null);
  assert.equal(cjQuery('holiday', '12'), null);
  assert.equal(cjQuery('holiday', '01234').params.keyWord, 'christmas');
  assert.equal(cjQuery('trending', '01234').params.productFlag, '0');
  assert.equal(cjQuery('trending', '01234').params.verifiedWarehouse, '1');
});

test('Christmas shortlist excludes duplicates, ads, personalization and risky categories', async () => {
  const { selectCatalog } = await moduleAsync;
  const list = [
    { id: 'ads', nameEn: 'Christmas Gift Bag', isAd: 1 },
    { id: 'no', nameEn: 'Christmas Lights' },
    { id: 'custom', nameEn: 'Christmas Gift Bag', isPersonalized: 1 },
    { id: 'good', nameEn: 'Christmas Gift Bag' },
    { id: 'good', nameEn: 'Christmas Gift Bag' },
    { id: 'evergreen', nameEn: 'Travel Organizer' },
  ];
  assert.deepEqual(selectCatalog({ content: [{ productList: list }] }, 'holiday').map(p => p.id), ['good']);
});

test('supplier-level stock and foreign or unverified variants do not pass', async () => {
  const { selectStockedVariant } = await moduleAsync;
  assert.equal(selectStockedVariant(variants, { inventories: [{ countryCode: 'US', cjInventoryNum: 50 }] }), undefined);
  assert.equal(selectStockedVariant(variants, stock).stock, 12);
  assert.equal(selectStockedVariant([{ ...variants[0], variantSellPrice: '' }], stock), undefined);
});

test('quotes must meet price cap, known transit, and Christmas cutoff', async () => {
  const { selectQuote } = await moduleAsync;
  const quotes = [
    { logisticName: 'Unknown', logisticAging: 'TBD', logisticPrice: '0' },
    { logisticName: 'Over budget', logisticAging: '2-3', logisticPrice: '20.00' },
    { logisticName: 'Domestic', logisticAging: '2-5', logisticPrice: '4.71' },
  ];
  const chosen = selectQuote(quotes, 525, 'holiday', now);
  assert.equal(chosen.method, 'Domestic');
  assert.equal(chosen.landed, 996);
  assert.ok((chosen.price - chosen.landed) / chosen.price >= 0.4);
  assert.equal(selectQuote(quotes, 525, 'holiday', new Date('2026-12-16T12:00:00Z')), undefined);
});

test('one scan validates variants and freight, and performs no listing or ordering', async () => {
  const { cjQuery, sourceCjProducts } = await moduleAsync;
  const called = [];
  const transport = async (path, query, body) => {
    called.push(path);
    if (path === '/product/listV2') return { content: [{ productList: [{ id: 'good', nameEn: 'Christmas Gift Bag' }] }] };
    if (path === '/product/variant/query') return variants;
    if (path === '/product/stock/getInventoryByPid') return stock;
    assert.equal(path, '/logistic/freightCalculate');
    assert.deepEqual(body, { startCountryCode: 'US', endCountryCode: 'US', zip: '01234', products: [{ vid: 'variant-1', quantity: 1 }] });
    return [{ logisticName: 'Domestic', logisticAging: '2-5', logisticPrice: '4.71' }];
  };
  const query = cjQuery('holiday', '01234');
  const result = await sourceCjProducts(query, transport, now);
  assert.equal(result.candidates[0].sku, 'CJ-TEST');
  assert.equal(called.length, 4);
  const closed = await sourceCjProducts(query, () => assert.fail('No off-season API calls'), new Date('2026-12-25T12:00:00Z'));
  assert.equal(closed.seasonClosed, true);
});

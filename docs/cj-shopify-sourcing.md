# MAD Warehouse supplier sourcing

MADSI Business Center can screen CJdropshipping's Christmas catalog and supplier-flagged trending products without writing to Shopify. A CJ trend flag is not a sales prediction. An unpublished Shopify draft alone is not a fulfillment connection.

## Owner setup

1. In Shopify Admin, open CJdropshipping and verify the exact MAD Warehouse store, `uunwqe-eu.myshopify.com`, is authorized in your CJ account. Follow [CJ's Shopify authorization guide](https://cjdropshipping.com/integrations/shopify).
2. Set the existing `madsi-shopify` Edge Function's `CJ_ACCESS_TOKEN` in Supabase Edge Function secrets. Use the access token from [CJ's Authentication API](https://developers.cjdropshipping.com/en/api/api2/api/auth.html), not the API key. Never put either value in GitHub, browser code, chat or logs. Rotate the token before expiry. Deploy the Edge Function with the new `cj-sourcing.js` module and its existing helper, using the existing production deployment policy and JWT settings.
3. Release the matching frontend. As the MADSI owner, run one scan for a representative U.S. ZIP and compare the supplier SKU, stock and route with the CJ dashboard. Confirm a non-owner cannot trigger a scan and that repeated or missing results never create listings.

## Execution boundaries

- One owner-triggered scan checks up to two candidates. It calls CJ's [catalog, variant and warehouse APIs](https://developers.cjdropshipping.com/en/api/api2/api/product.html) and [freight estimate endpoint](https://developers.cjdropshipping.com/en/api/api2/api/logistic.html). A full run consumes up to 110 [CJ API points](https://developers.cjdropshipping.com/en/api/api2/standard/points.html). There is no paid usage, purchasing, listing, publishing or recurring scan configured by this feature; CJ account terms still apply to each API call.
- The shortlist requires ten verified U.S. units for the exact variant, a domestic freight quote with an estimated upper transit of eight days or less, and a suggested price no higher than $39.99 at 40% preliminary margin before store fees, ads, returns and taxes. Christmas candidates must fit their quote plus week-long buffer before Dec. 25. None of these estimates is a promise, and product-category filters do not replace merchant compliance review.
- List or link the selected SKU through CJ only after confirming it in the supplier dashboard, variant mapping, handling time, real shipping cost, and margin. Do not independently draft the same product and then import it a second time.

# Shopify German LUCID Packaging Weight Calculator (Browser-Local)

**Live Free Tool:** https://kealm-lucid-app.karmiy-hong.workers.dev/

A **100% browser-local (DSGVO / GDPR)** calculator that turns native Shopify Orders CSV exports into German **ZSVR LUCID** material weight totals (`0.001 kg` precision, comma-decimal formatting) for year-end actuals and **Planmengenmeldung 2027**.

> **Zero Server Uploads:** Order CSV parsing runs inside a local Web Worker in your browser. No customer, SKU, or order data ever leaves your device.

## Key Features

- **Native Shopify Orders CSV Support:** Correctly groups multi-line Shopify continuation rows by order so shipping cartons, filler, and tape are never double-counted per SKU.
- **DE-Only & Cancellation Filtering:** Automatically filters `Shipping Country = DE` and excludes orders with `Canceled at` or refunded status.
- **Per-SKU + Outer Carton Rules:** Enter primary packaging weights per SKU (plastic, paper/cardboard, glass, aluminum, steel, composites) plus parcel carton/filler rules.
- **2027 VerpackDG Ready:** Supports 2027 ZSVR LUCID material categories, `0.001 kg` summary CSV export, and single-operator LUCID XML drafts.
- **Bilingual (`EN` / `DE`):** Instant switch between English (`/shopify-lucid-calculator`) and German (`/verpackg-mengenmeldung-2027`).

## Run Locally

```bash
npm install
npm test
npm run dev
```

## License

MIT

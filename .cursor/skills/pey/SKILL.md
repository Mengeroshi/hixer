---
name: pey
description: Documents the Pey CoDi REST API (QR, push notifications, payment links, bank accounts, transactions, and webhooks) and how Hixy calls it. Use when adding or changing Pey, CoDi, checkout, payment links, CLABE bank accounts, or payment webhooks.
---

# Pey

Pey charges in MXN with CoDi. Production base URL is `https://api.pey.mx`. Send `Authorization: Bearer` with `PEY_API_KEY`. There is no sandbox. Spec version `2026-10-20`: [API reference](https://docs.pey.mx/docs/category/api-reference/) and [openapi.json](https://docs.pey.mx/openapi.json).

Field tables, statuses, and webhook payloads are in [reference.md](reference.md). Read that file before adding an endpoint or reading a response field. Do not invent fields that are not there.

## In this repo

Call Pey only through `src/server/pey.ts`. Checkout procedures in `src/server/api/routers/checkout.ts` create the Pey payable and an `Order`. Amounts are the peso values already stored on the mix. Do not scale them.

| Feature | Wrapper | Endpoint |
|---|---|---|
| CoDi QR | `createCodiQr` | `POST /codi/qr` |
| CoDi push | `createCodiPush` | `POST /codi/pn` |
| Payment link | `createPaymentLink` | `POST /payment-link/create` |
| Read a link | `getPaymentLink` | `GET /payment-link/{id}` |
| Read a transaction | `getTransaction` | `GET /transaction/{id}` |
| Transactions for a QR | `getCodiQrTransactions` | `GET /transaction/codi/qr/{id}` |

These exist in the API and are not wrapped yet: register and get a bank account, update a payment link amount, list transactions for the API key, and list paid transactions for a bank account. Add a function in `src/server/pey.ts` before calling them from a router. `PEY_BANK_ACCOUNT_ID` is the optional default `bankAccountId`.

`peyRequest` accepts a bare JSON body or `{ data }` when `data.id` is a string. Error text comes from `error.message`, then `message`.

## Rules that are easy to get wrong

- Amounts are MXN pesos. A QR `amount` of `0` lets the payer type the amount. Push and payment-link amounts must be greater than `0`. Push amount is at most `1_000_000`.
- A CoDi QR id (Banxico IDC, `id` / `codiQrId`) is not a transaction id. `GET /transaction/{id}` 404s for a QR id. Use `GET /transaction/codi/qr/{id}`.
- A QR can be paid more than once until it expires. Each payment has its own `transactionId`.
- `numRef` is 1 to 7 digits. QR `concept` is at most 40 characters. QR `expiration` is `0` (never) or at least `360` seconds. Push `expiration` is at least `360`. Hixy sends `600` for QR and `360` for push.
- `phoneNumber` is a 10-digit string. Payment-link `successUrl` and `backUrl` must be HTTPS.
- `bankAccountId` must be an `ACTIVE` account from Register Bank Account. Omit it to use the CoDi account tied to the API key. Registration can take up to 5 business days.
- Only a `PENDING` payment link can change, and only its `amount`.
- List endpoints page with `nextToken`. API-key and bank-account lists return 80 items. QR transactions return 20. Bank-account transactions are `PAID` only.
- Metadata is up to 50 scalar pairs. Keys up to 40 characters, values up to 500. Responses return every value as a string.

## Webhooks

Pey signs deliveries with [Standard Webhooks](https://www.standardwebhooks.com/). Verify the raw body. `webhook-id` is the idempotency key. Hixy does not receive these yet.

| Event | When |
|---|---|
| `codi.qr.payment_received` | One payment on an API QR |
| `codi.pn.payment_received` | A push payment completes |
| `payment_link.status_updated` | Link becomes `PROCESSING`, `PARTIAL`, or `PAID` |
| `bank.account.updated` | A registered account becomes `ACTIVE` |

# Pey API reference

Source: OpenAPI `2026-10-20` at https://docs.pey.mx/openapi.json and the pages under https://docs.pey.mx/docs/category/api-reference/. Production server: `https://api.pey.mx`. Auth: `Authorization: Bearer <API key>`.

Shared error body: `{ error: { message, type, requestId } }`.

| Status | Meaning | `type` values seen |
|---|---|---|
| 400 | Invalid or missing fields | `INVALID_REQUEST`, `INCOMPLETE_PARAMETERS`, `INVALID_PARAMETER`, `INVALID_AMOUNT`, `INVALID_STATE`, `INVALID_CLABE`, `INVALID_URL`, `INVALID_HAS_TIP`, `INVALID_CLIENT_REFERENCE_ID`, `PEY_CONSISTENCY_ERROR`, `BAD_REQUEST`, `AUTH_ERROR`, `REQUEST_PARSING_ERROR`, `INVALID_PARAMETERS` |
| 403 | API key cannot access that resource | `FORBIDDEN` |
| 404 | Missing, or owned by another API key | `NOT_FOUND`, `BANK_ACCOUNT_NOT_FOUND` |
| 409 | Link is not `PENDING`, or a concurrent update | `PAYMENT_LINK_NOT_PENDING`, `CONCURRENT_UPDATE` |
| 429 | Call limit for the period | `CALL_LIMIT_REACHED` |
| 500 | Server error | `INTERNAL_SERVER_ERROR` |
| 503 | Maintenance | `SERVICE_UNAVAILABLE`, `FLAGS_UNAVAILABLE` |

Not every endpoint returns every status. Create Payment Link has no 503 in the spec. Update Payment Link is the only 409.

## POST /codi/qr

Creates a CoDi QR through Banxico. Doc: https://docs.pey.mx/docs/api/create-qr/

Request:

| Field | Required | Rules |
|---|---|---|
| `amount` | yes | MXN. `>= 0`. `0` lets the payer enter the amount. |
| `concept` | no | Shown to the payer. Max 40 characters. |
| `expiration` | no | Seconds. `0` never expires (default). Otherwise `>= 360`. Payable more than once until it expires. |
| `numRef` | no | `^[0-9]{1,7}$`. Default `"0"`. |
| `generateImage` | no | Default `false`. `true` adds `qrImage` and is slower. |
| `bankAccountId` | no | ULID of an `ACTIVE` registered account. |
| `metadata` | no | Up to 50 scalar pairs. Key `<= 40`, value `<= 500`. |

`201`: `id` (Banxico IDC), `qrString`, `qrImage` (base64 PNG, or `null` if image generation failed; the QR still exists).

## POST /codi/pn

Sends a CoDi push to a phone. Doc: https://docs.pey.mx/docs/api/create-push-notification/

Request:

| Field | Required | Rules |
|---|---|---|
| `amount` | yes | MXN. `> 0` and `<= 1000000`. |
| `phoneNumber` | yes | `^[0-9]{10}$`. |
| `concept` | no | Shown to the payer. |
| `expiration` | no | Seconds. Default `360`. Must be `>= 360`. |
| `numRef` | no | `^[0-9]{1,7}$`. Default `"0"`. |
| `bankAccountId` | no | ULID of an `ACTIVE` registered account. |
| `metadata` | no | Same limits as QR metadata. |

`200`: `transactionId` (ULID) and `codiId` (20-digit Banxico folio).

## POST /bank-account

Registers a CLABE. It starts `PENDING` and becomes `ACTIVE` after Banxico registration, up to 5 business days. Doc: https://docs.pey.mx/docs/api/register-bank-account/

Request: `alias`, `name`, `clabe` (`^[0-9]{18}$`, valid check digit, CoDi-enabled bank), `entity` (`BUSINESS` or `PERSON`) are required. `taxId` is optional, 12 characters for a business and 13 for a person.

`200`: `id` (ULID) and `codiStatus` (`PENDING`, `PROCESSING`, `ACTIVE`, `ERROR`).

## GET /bank-account/{id}

Full bank account. Doc: https://docs.pey.mx/docs/api/get-bank-account/ and https://docs.pey.mx/docs/types/bank-account/

`200`: `id`, `alias`, `name`, `clabe`, `entity`, `taxId` (only if sent), `codiStatus`, `errorMessage` (only when `ERROR`), `dateCreated` (Unix seconds).

`codiStatus`: `PENDING` not sent to Banxico yet, `PROCESSING` in progress, `ACTIVE` can receive payments, `ERROR` see `errorMessage`. Only `ACTIVE` can be a `bankAccountId`.

## POST /payment-link/create

Doc: https://docs.pey.mx/docs/api/create-payment-link/

Request: `amount` (`> 0` MXN), `successUrl` (HTTPS), `backUrl` (HTTPS) are required. Optional: `hasTip` (default `false`), `clientReferenceId` (max 255), `metadata` (same limits as QR), `isMultiplePayments` (default `false`).

`200`: `id` (ULID) and `url`.

## POST /payment-link/update

Changes only `amount` while status is `PENDING`. Doc: https://docs.pey.mx/docs/api/update-payment-link/

Request: `paymentLinkId`, `amount` (`> 0`). More than 2 decimal places are rounded.

`200`: `id`, `amount`. `409` when the link is no longer pending or the update races.

## GET /payment-link/{id}

Doc: https://docs.pey.mx/docs/api/get-payment-link/

`200`: `id`, `amount`, `status` (`PENDING`, `PROCESSING`, `PAID`, `PARTIAL`), `successUrl`, `backUrl`, `hasTip`, `paymentMethods` (string array), `dateCreated` (Unix seconds), `clientReferenceId`, `metadata` (values are strings), `isMultiplePayments`, `remainingAmount` (`>= 0`), `transactionCount`, `transactions`.

Each transaction entry is the short object: `transactionId`, `paymentMethod`, `datePaid`, `amount`, `amountBreakdown` (`base`, `tip` if `> 0`, `fee` if `> 0`), `applicationFee` (number or null), `metadata`.

## GET /transaction/{id}

One transaction owned by this API key. A QR IDC is not a transaction id. Doc: https://docs.pey.mx/docs/api/get-transaction/

`200`: `id`, `status` (`PENDING`, `PAID`), `amount`, `amountBreakdown` (`base`, `tip`, `fee`), `currency` (ISO 4217), `paymentMethod` (`CARD`, `CODI`), `payableType` (`PAYMENT_LINK`, `API_CODI_QR`, `API_CODI_PN`), `payableId`, `description`, `applicationFee`, `dateCreated`, `datePaid` (once paid), `metadata`.

## GET /transaction/api-key

All transactions for the bearer key. 80 per page, newest first. Query `nextToken` for the next page; it is `null` when finished. Doc: https://docs.pey.mx/docs/api/get-api-key-transactions/

`200`: `items` (same shape as Get Transaction), `nextToken`.

## GET /transaction/bank-account/{id}

Paid CoDi transactions created with that `bankAccountId`. 80 per page, newest first. Query `nextToken`. Doc: https://docs.pey.mx/docs/api/get-bank-account-transactions/

`200` items: `status` is only `PAID`, `paymentMethod` is only `CODI`, `payableType` is `API_CODI_QR` or `API_CODI_PN`. `metadata` includes `externalMetadata` (custom pairs, values as strings). `404` type is `BANK_ACCOUNT_NOT_FOUND`.

## GET /transaction/codi/qr/{id}

Transactions for one QR IDC. 20 per page, newest first. Query `nextToken`. Doc: https://docs.pey.mx/docs/api/get-co-di-qr-transactions/

`200` items: `id`, `status` (`PENDING` or `PAID`), `amount`, `amountBreakdown`, `currency`, `paymentMethod` (`CODI`), `description` (the QR concept), `applicationFee`, `dateCreated`, `datePaid`, `metadata`.

## Types

Amount breakdown (https://docs.pey.mx/docs/types/amount-breakdown/): `base`, `tip`, `fee`. List and link payloads omit a component when it is zero.

Transaction object inside payment links (https://docs.pey.mx/docs/types/transaction-object/): `transactionId`, `paymentMethod`, `datePaid`, `amount` (includes tip and fee), `amountBreakdown`, `applicationFee`, `metadata`. Get Transaction is the full resource.

Metadata (https://docs.pey.mx/docs/types/metadata-response/) depends on the flow. CoDi fields: `clabe` (18 digits, payer), `bankCode` (Banxico, 5 digits), `accountType` (2 digits), `description`, `trackingKey`. `externalMetadata` is the custom object sent at create time, with values returned as strings.

## Webhooks

Docs: https://docs.pey.mx/docs/category/webhooks/. Signed with Standard Webhooks. Verify the raw body. `webhook-id` deduplicates.

### codi.qr.payment_received

https://docs.pey.mx/docs/webhooks/codi/qr/

One event per payment. Fields: `type`, `amount`, `apiKeyId`, `bankAccountId` (only if sent at create), `codiQrId`, `concept`, `datePaid`, `metadata`, `numRef`, `transactionId`.

### codi.pn.payment_received

https://docs.pey.mx/docs/webhooks/codi/pn/

Same fields as the QR event except there is no `codiQrId`. `type` is `codi.pn.payment_received`.

### payment_link.status_updated

https://docs.pey.mx/docs/webhooks/payment-link/status-update/

`status` is `PROCESSING`, `PARTIAL`, or `PAID`. Also `apiKeyId`, `type`, `paymentLinkId`, `clientReferenceId`, `remainingAmount` (`0` when `PAID`), `transactions` (transaction objects).

### bank.account.updated

https://docs.pey.mx/docs/webhooks/bank-account/updated/

Sent only on the transition to `ACTIVE`. `PENDING`, `PROCESSING`, and `ERROR` do not send a webhook. Fields: `type` (`bank.account.updated`), `bankAccountId`, `name`, `ownerType` (`API_KEY` for API registrations), `ownerId`, `taxId`, `codiStatus` (`ACTIVE`), `clabe`, `entity`. No `alias`, `errorMessage`, or `dateCreated`.

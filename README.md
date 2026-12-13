# OPay Node.js SDK

Node.js client for OPay API v3 endpoints. This repository is a community-maintained SDK; verify endpoint availability, credentials, limits, amount units and request requirements with OPay before production use.

## Credentials and environment

Obtain API credentials from your OPay merchant account. Keep the public key, private/secret key and merchant ID in environment variables or a secret manager. Never commit credentials or print signatures and secrets in logs.

### Test this repository's fixes

The changes in this branch are not yet published to npm. To test this exact code, clone the repository and install its dependencies:

```bash
git clone https://github.com/gafargh100-sudo/opay-nodejs-sdk.git
cd opay-nodejs-sdk
git checkout fix/transfer-signing-validation
npm install
npm test
npm run build
```

Do not use `npm install opay-node` to test these changes until a new version is published; that command installs the separately published npm package, not this branch.

```js
const OPay = require('opay-node');

const required = ['OPAY_PUBLIC_KEY', 'OPAY_PRIVATE_KEY', 'OPAY_MERCHANT_ID'];
for (const name of required) {
  if (!process.env[name]) throw new Error(`Missing environment variable: ${name}`);
}

const environment = process.env.OPAY_ENV || 'development';
if (!['development', 'sandbox', 'production', 'live'].includes(environment)) {
  throw new Error('OPAY_ENV must be development, sandbox, production or live');
}

const opay = new OPay(
  process.env.OPAY_PUBLIC_KEY,
  process.env.OPAY_PRIVATE_KEY,
  process.env.OPAY_MERCHANT_ID,
  environment
);
```

Use `development` or `sandbox` for test credentials and `production` or `live` only with production credentials. Confirm the currently supported sandbox hostname and HTTPS requirements with OPay before use.

## Prepare a wallet transfer without sending it

Use `prepareWalletTransfer` to validate and sign an NGN wallet-transfer request for inspection. This method does not call OPay, does not use the HTTP client, and cannot initiate a transfer.

```js
const prepared = opay.prepareWalletTransfer({
  amount: '100', // illustrative integer only; NOT an NGN value recommendation
  reason: 'Approved payment',
  reference: 'YOUR-UNIQUE-REFERENCE',
  receiver: {
    name: 'Recipient name',
    phoneNumber: '+2348012345678',
    type: 'USER'
  }
});

console.log(prepared.status); // PREPARED_NOT_SENT
console.log(prepared.url);
console.log(prepared.preview); // recipient phone and authorization are redacted
// prepared.body and prepared.headers contain the exact signed request data.
// Treat them as sensitive; do not log or share them.
```

The returned object contains the canonical JSON body and HMAC-SHA512 authorization header for review. It is a prepared request only: this method never submits it. The helper accepts a positive integer amount string and supports NG / NGN only. The OPay-maintained PHP SDK's public wallet-transfer example passes an integer amount of `100` and serializes it as a string, but that example does not establish the amount unit or the NGN value. Confirm the amount unit and any limits in your own merchant integration specification before sending.

## Wallet transfer

The wallet-transfer payload follows the OPay-maintained PHP SDK example: amount, currency, country, reason, reference, and a receiver object containing name, phone number and type (`USER` or `MERCHANT`). The PHP SDK example does not establish the amount unit, so do not assume that `100` means ₦100 or 100 kobo.

```js
async function transferToWallet() {
  const result = await opay.transferToUserWallet({
    amount: '100', // illustrative only; confirm the unit with OPay
    country: 'NG',
    currency: 'NGN',
    reason: 'Approved payment',
    reference: 'YOUR-UNIQUE-REFERENCE', // persist this reference for reconciliation
    receiver: {
      name: 'Recipient name',
      phoneNumber: '+2348000000000',
      type: 'USER'
    }
  });

  return result.body;
}
```

A successful HTTP response is not sufficient proof of settlement. Store the merchant reference and use `walletTransferStatus` with the API-required status fields to reconcile the final transaction state. Do not blindly retry a timed-out transfer: first query its status to avoid duplicate payments.

## Tests

```bash
npm test
```

Tests run locally and do not contact OPay or initiate transfers.

## Security notes

- Do not commit API keys, merchant secrets, recipient data or production transaction logs.
- Use HTTPS for API requests.
- Keep production credentials separate from sandbox credentials.
- Validate recipient details and amount units before creating a transfer.
- Use a unique, persisted reference for each business transaction.
- Treat timeouts and ambiguous responses as unknown until the status endpoint confirms the outcome.
- Review OPay's current API documentation and obtain approval for production transfers.

## Project status

This is an independent community SDK, not an official OPay-maintained Node.js package. API compatibility must be confirmed against the merchant's current OPay integration documentation.

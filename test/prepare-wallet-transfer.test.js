'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const OPay = require('../src/OPay');

const validTransfer = () => ({
  amount: '3000000',
  reason: 'Local preparation test',
  reference: 'PREPARE-ONLY-001',
  receiver: {
    name: 'Test Recipient',
    phoneNumber: '+2348000000000',
    type: 'USER',
  },
});

test('prepares a signed production wallet request without making a network call', () => {
  const secret = 'local-test-secret-not-a-production-key';
  const client = new OPay('public-test-key', secret, 'merchant-test-id', 'production');
  client.httpClient = {
    post: () => {
      throw new Error('prepareWalletTransfer must never call the HTTP client');
    },
  };

  const prepared = client.prepareWalletTransfer(validTransfer());
  const expectedSignature = crypto.createHmac('sha512', secret)
    .update(prepared.body, 'utf8')
    .digest('hex');

  assert.equal(prepared.status, 'PREPARED_NOT_SENT');
  assert.equal(prepared.method, 'POST');
  assert.equal(prepared.url, 'https://cashierapi.opayweb.com/api/v3/transfer/toWallet');
  assert.equal(prepared.headers.Authorization, `Bearer ${expectedSignature}`);
  assert.equal(prepared.headers.MerchantID, 'merchant-test-id');
  assert.deepEqual(JSON.parse(prepared.body), {
    amount: '3000000',
    country: 'NG',
    currency: 'NGN',
    reason: 'Local preparation test',
    receiver: {
      name: 'Test Recipient',
      phoneNumber: '+2348000000000',
      type: 'USER',
    },
    reference: 'PREPARE-ONLY-001',
  });
  assert.equal(prepared.preview.receiver.phoneNumber, '••••0000');
  assert.equal(prepared.preview.authorization, 'Bearer [REDACTED SIGNATURE]');
});

test('uses the sandbox URL when the client is configured for sandbox', () => {
  const client = new OPay('public-test-key', 'local-test-secret', 'merchant-test-id', 'sandbox');
  const prepared = client.prepareWalletTransfer(validTransfer());
  assert.equal(prepared.url, 'https://sandbox-cashierapi.opayweb.com/api/v3/transfer/toWallet');
});

test('rejects non-positive or non-integer amount strings', () => {
  const client = new OPay('public-test-key', 'local-test-secret', 'merchant-test-id', 'production');
  for (const amount of ['', '0', '-1', '1.50', '100 NGN', 100]) {
    assert.throws(
      () => client.prepareWalletTransfer({ ...validTransfer(), amount }),
      /amount/
    );
  }
});

test('rejects missing wallet recipient fields', () => {
  const client = new OPay('public-test-key', 'local-test-secret', 'merchant-test-id', 'production');
  const missingPhone = validTransfer();
  delete missingPhone.receiver.phoneNumber;
  assert.throws(() => client.prepareWalletTransfer(missingPhone), /receiver.phoneNumber/);
});

test('rejects currencies outside the NGN wallet-transfer helper scope', () => {
  const client = new OPay('public-test-key', 'local-test-secret', 'merchant-test-id', 'production');
  assert.throws(
    () => client.prepareWalletTransfer({ ...validTransfer(), currency: 'USD' }),
    /NG \/ NGN/
  );
});

test('refuses to prepare a signed request without a private key', () => {
  const client = new OPay('public-test-key', '', 'merchant-test-id', 'production');
  assert.throws(() => client.prepareWalletTransfer(validTransfer()), /private key is required/);
});


test('maps development and sandbox aliases to the HTTPS sandbox host', () => {
  for (const environment of ['development', 'sandbox', 'dev', 'local', 'Sandbox']) {
    const client = new OPay('public-test-key', 'local-test-secret', 'merchant-test-id', environment);
    assert.equal(
      client.httpClientOptions.prefixUrl,
      'https://sandbox-cashierapi.opayweb.com/api/v3/',
      environment
    );
    assert.equal(client.httpClientOptions.prefixUrl.startsWith('https://'), true);
  }
});

test('maps production and live aliases to the HTTPS production host', () => {
  for (const environment of ['production', 'live']) {
    const client = new OPay('public-test-key', 'local-test-secret', 'merchant-test-id', environment);
    assert.equal(
      client.httpClientOptions.prefixUrl,
      'https://cashierapi.opayweb.com/api/v3/',
      environment
    );
    assert.equal(client.httpClientOptions.prefixUrl.startsWith('https://'), true);
  }
});

test('rejects unknown environment names instead of silently selecting production', () => {
  assert.throws(
    () => new OPay('public-test-key', 'local-test-secret', 'merchant-test-id', 'staging'),
    /Unknown OPay environment/
  );
});

test('requires a public key and merchant ID before creating an API client', () => {
  assert.throws(
    () => new OPay('', 'local-test-secret', 'merchant-test-id', 'sandbox'),
    /public key and merchant ID are required/
  );
  assert.throws(
    () => new OPay('public-test-key', 'local-test-secret', '', 'sandbox'),
    /public key and merchant ID are required/
  );
});

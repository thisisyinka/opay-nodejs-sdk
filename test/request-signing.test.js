'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { generatePrivateKey, getClientBody } = require('../src/lib/utils');
const alphabetizeObjectKeys = require('alphabetize-object-keys');

const transferConfig = {
  body: {
    amount$: String,
    country: String,
    currency: String,
    reason$: String,
    receiver$: Object,
    'receiver.name$': String,
    'receiver.phoneNumber$': String,
    'receiver.type$': String,
    reference$: String,
  },
};

const validTransfer = () => ({
  amount: '3000000',
  country: 'NG',
  currency: 'NGN',
  reason: 'Food and grocery',
  receiver: {
    name: 'Test Recipient',
    phoneNumber: '+2348000000000',
    type: 'USER',
  },
  reference: 'TEST-REFERENCE-001',
});

test('serializes transfer payload with recursively sorted keys', () => {
  const result = getClientBody(transferConfig, alphabetizeObjectKeys(validTransfer()));
  assert.equal(result, JSON.stringify({
    amount: '3000000',
    country: 'NG',
    currency: 'NGN',
    reason: 'Food and grocery',
    receiver: {
      name: 'Test Recipient',
      phoneNumber: '+2348000000000',
      type: 'USER',
    },
    reference: 'TEST-REFERENCE-001',
  }));
});

test('rejects invalid nested recipient field types', () => {
  const payload = validTransfer();
  payload.receiver.phoneNumber = 8000000000;
  assert.throws(
    () => getClientBody(transferConfig, alphabetizeObjectKeys(payload)),
    /receiver\.phoneNumber.*invalid type/
  );
});

test('rejects missing required nested recipient fields', () => {
  const payload = validTransfer();
  delete payload.receiver.name;
  assert.throws(
    () => getClientBody(transferConfig, alphabetizeObjectKeys(payload)),
    /receiver\.name is required/
  );
});

test('omits absent optional fields instead of serializing null', () => {
  const config = { body: { required$: String, optional: String } };
  assert.equal(getClientBody(config, { required: 'yes' }), '{"required":"yes"}');
});

test('generates HMAC-SHA512 over canonical JSON bytes', () => {
  const key = 'test-secret-not-a-real-key';
  const data = { amount: '3000000', currency: 'NGN' };
  const expected = crypto.createHmac('sha512', key)
    .update(JSON.stringify(data), 'utf8')
    .digest('hex');
  assert.equal(generatePrivateKey(key, data), expected);
});

const OPay = require('../src/OPay');

test('builds transfer request with canonical JSON and matching HMAC header', async () => {
  const secret = 'local-test-secret';
  const client = new OPay('public-test-key', secret, 'merchant-test-id', 'production');
  let captured;
  client.httpClient = {
    post: (path, options) => {
      captured = { path, options };
      return Promise.resolve({ body: { code: '00000' } });
    },
  };

  await client.transferToUserWallet(validTransfer());

  assert.equal(captured.path, 'transfer/toWallet');
  const parsedBody = JSON.parse(captured.options.body);
  assert.equal(parsedBody.amount, '3000000');
  assert.equal(parsedBody.receiver.phoneNumber, '+2348000000000');

  const expectedSignature = crypto.createHmac('sha512', secret)
    .update(captured.options.body, 'utf8')
    .digest('hex');
  assert.equal(captured.options.headers.Authorization, 'Bearer ' + expectedSignature);
});

test('refuses signature-authenticated requests without a private key', () => {
  const client = new OPay('public-test-key', '', 'merchant-test-id', 'production');
  client.httpClient = { post: () => { throw new Error('HTTP must not be called'); } };
  assert.throws(() => client.transferToUserWallet(validTransfer()), /private key is required/);
});

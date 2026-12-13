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

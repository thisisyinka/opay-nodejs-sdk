'use strict';

const { generatePrivateKey } = require('./utils');

const sortRecursively = (value) => {
  if (Array.isArray(value)) return value.map(sortRecursively);
  if (value && typeof value === 'object') {
    return Object.keys(value).sort().reduce((result, key) => {
      result[key] = sortRecursively(value[key]);
      return result;
    }, {});
  }
  return value;
};

const requiredString = (value, field) => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`Param: ${field} must be a non-empty string`);
  }
  return value.trim();
};

/**
 * Build a signed OPay NGN wallet-transfer request without transmitting it.
 * The returned request is for inspection or an explicitly controlled caller;
 * this function never imports an HTTP client or performs network I/O.
 */
const prepareWalletTransfer = ({ privateKey, merchantID, baseUrl, params }) => {
  if (typeof privateKey !== 'string' || privateKey.length === 0) {
    throw new TypeError('A non-empty OPay private key is required');
  }
  const merchant = requiredString(merchantID, 'merchantID');
  const urlBase = requiredString(baseUrl, 'baseUrl');
  if (!/^https:\/\//i.test(urlBase)) {
    throw new TypeError('OPay API base URL must use HTTPS');
  }
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    throw new TypeError('Argument: params must be an object');
  }

  const amount = requiredString(params.amount, 'amount');
  if (!/^\\d+$/.test(amount) || !/[1-9]/.test(amount)) {
    throw new TypeError('Param: amount must be a positive integer string in the API amount unit');
  }

  const country = params.country === undefined ? 'NG' : requiredString(params.country, 'country');
  const currency = params.currency === undefined ? 'NGN' : requiredString(params.currency, 'currency');
  if (country !== 'NG' || currency !== 'NGN') {
    throw new TypeError('This preparation helper supports NG / NGN wallet transfers only');
  }

  const reason = requiredString(params.reason, 'reason');
  const reference = requiredString(params.reference, 'reference');
  const receiver = params.receiver;
  if (!receiver || typeof receiver !== 'object' || Array.isArray(receiver)) {
    throw new TypeError('Param: receiver must be an object');
  }

  const payloadObject = sortRecursively({
    amount,
    country,
    currency,
    reason,
    receiver: {
      name: requiredString(receiver.name, 'receiver.name'),
      phoneNumber: requiredString(receiver.phoneNumber, 'receiver.phoneNumber'),
      type: requiredString(receiver.type, 'receiver.type'),
    },
    reference,
  });
  const body = JSON.stringify(payloadObject);
  const signature = generatePrivateKey(privateKey, payloadObject);
  const url = `${urlBase.replace(/\\/+$/, '')}/transfer/toWallet`;
  const headers = Object.freeze({
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'Cache-Control': 'no-cache',
    Authorization: `Bearer ${signature}`,
    MerchantID: merchant,
  });

  return Object.freeze({
    status: 'PREPARED_NOT_SENT',
    method: 'POST',
    url,
    headers,
    body,
    preview: Object.freeze({
      amount,
      country,
      currency,
      reason,
      reference,
      receiver: Object.freeze({
        name: payloadObject.receiver.name,
        phoneNumber: `••••${payloadObject.receiver.phoneNumber.slice(-4)}`,
        type: payloadObject.receiver.type,
      }),
      authorization: 'Bearer [REDACTED SIGNATURE]',
      merchantID: '[REDACTED]',
    }),
  });
};

module.exports = prepareWalletTransfer;

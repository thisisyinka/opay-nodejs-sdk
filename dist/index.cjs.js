'use strict';

var got = require('got');
var _isEmpty = require('lodash.isempty');
var isObject = require('lodash.isobject');
var some = require('lodash.some');
var alphabetizeObjectKeys = require('alphabetize-object-keys');
var sortBy = require('lodash.sortby');
var getKeys = require('lodash.keys');
var forEach = require('lodash.foreach');
var crypto = require('crypto');

function _interopDefaultLegacy (e) { return e && typeof e === 'object' && 'default' in e ? e : { 'default': e }; }

var got__default = /*#__PURE__*/_interopDefaultLegacy(got);
var _isEmpty__default = /*#__PURE__*/_interopDefaultLegacy(_isEmpty);
var isObject__default = /*#__PURE__*/_interopDefaultLegacy(isObject);
var some__default = /*#__PURE__*/_interopDefaultLegacy(some);
var alphabetizeObjectKeys__default = /*#__PURE__*/_interopDefaultLegacy(alphabetizeObjectKeys);
var sortBy__default = /*#__PURE__*/_interopDefaultLegacy(sortBy);
var getKeys__default = /*#__PURE__*/_interopDefaultLegacy(getKeys);
var forEach__default = /*#__PURE__*/_interopDefaultLegacy(forEach);
var crypto__default = /*#__PURE__*/_interopDefaultLegacy(crypto);

var checkout = {
  /**
   * Initialize Transaction
   */
  initializeTransaction: {
    method: 'post',
    path: `cashier/initialize`,
    authorization: 'PUBLIC_KEY',
    body: {
      amount$: String,
      callbackUrl$: String,
      currency: String,
      expireAt$: String,
      mchShortName$: String,
      payMethods: Array,
      payTypes: Array,
      productDesc$: String,
      productName$: String,
      reference$: String,
      returnUrl$: String,
      userPhone$: String,
      userRequestIp$: String,
    },
    default_body: {
      currency: 'NGN',
      payMethods: ['account', 'qrcode', 'bankCard', 'bankAccount'],
      payTypes: ['BalancePayment', 'BonusPayment', 'OWealth'],
    },
  },

  /**
   * Cashier Status
   */
  cashierStatus: {
    method: 'post',
    path: `cashier/status`,
    authorization: 'PUBLIC_KEY',
    body: { orderNo$: String, reference$: String },
  },

  /**
   * Close Transaction
   */
  closeStatus: {
    method: 'post',
    path: `cashier/close`,
    authorization: 'PUBLIC_KEY',
    body: { orderNo$: String, reference$: String },
  },
};

var inquiry = {
  /**
   * Query Balance
   */
  queryBalance: {
    method: 'post',
    path: `balances`,
    authorization: 'PUBLIC_KEY',
    body: null,
  },

  /**
   * Validate OPay User
   */
  validateUser: {
    method: 'post',
    path: `info/user`,
    authorization: 'PUBLIC_KEY',
    body: { phoneNumber$: String },
  },

  /**
   * Validate OPay Merchant
   */
  validateMerchant: {
    method: 'post',
    path: `info/merchant`,
    authorization: 'PUBLIC_KEY',
    body: { email$: String },
  },

  /**
   * Validate Bank Account Number
   */
  validateBankAccount: {
    method: 'post',
    path: `verification/accountNumber/resolve`,
    authorization: 'PUBLIC_KEY',
    body: { bankAccountNo$: String, bankCode$: String, countryCode: String },
    default_body: { countryCode: 'NG' },
  },
};

var transfers = {
  /**
   * Transfer to User Wallet
   */
  transferToUserWallet: {
    method: 'post',
    path: `transfer/toWallet`,
    authorization: 'SIGNATURE',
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
    default_body: { country: 'NG', currency: 'NGN' },
  },

  /**
   * Transfer to Merchant Wallet
   */
  transferToMerchantWallet: {
    method: 'post',
    path: `transfer/toWallet`,
    authorization: 'SIGNATURE',
    body: {
      amount$: String,
      country: String,
      currency: String,
      reason$: String,
      receiver$: Object,
      'receiver.merchantId$': String,
      'receiver.name$': String,
      'receiver.type$': String,
      reference$: String,
    },
    default_body: { country: 'NG', currency: 'NGN' },
  },

  /**
   * Wallet Trasfer Status
   */
  walletTransferStatus: {
    method: 'post',
    path: `transfer/status/toWallet`,
    authorization: 'SIGNATURE',
    body: { orderNo$: String, reference$: String },
  },

  /**
   * Get list of banks
   */
  getBanks: {
    method: 'post',
    path: `banks`,
    authorization: 'PUBLIC_KEY',
    body: { countryCode: String },
    default_body: { countryCode: 'NG' },
  },

  /**
   * Get list of countries
   */

  getCountries: {
    method: 'post',
    path: `countries`,
    authorization: 'PUBLIC_KEY',
    body: null,
  },

  /**
   * Transfer to Bank
   */
  transferToBank: {
    method: 'post',
    path: `transfer/toBank`,
    authorization: 'SIGNATURE',
    body: {
      amount$: String,
      country$: String,
      currency$: String,
      reason$: String,
      receiver$: Object,
      'receiver.bankAccountNumber$': String,
      'receiver.bankCode$': String,
      'receiver.name$': String,
      reference$: String,
    },
    default_body: { country: 'NG', currency: 'NGN' },
  },

  /**
   * Bank Transfer status
   */
  bankTransferStatus: {
    method: 'post',
    path: `transfer/status/toBank`,
    authorization: 'SIGNATURE',
    body: { orderNo$: String, reference$: String },
  },
};

const sortObjectAlphabetically = (map) => {
  const keys = sortBy__default["default"](getKeys__default["default"](map), (a) => a);
  const newmap = {};
  forEach__default["default"](keys, (key) => {
    const value = map[key];
    newmap[key] = value && typeof value === 'object' && !Array.isArray(value)
      ? sortObjectAlphabetically(value)
      : value;
  });
  return newmap;
};

const pluckDeep = (obj, key) =>
  key.split('.').reduce((value, item) => value == null ? undefined : value[item], obj);

const setDeep = (obj, key, value) => {
  const parts = key.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    if (!obj[parts[i]] || typeof obj[parts[i]] !== 'object') obj[parts[i]] = {};
    obj = obj[parts[i]];
  }
  obj[parts[parts.length - 1]] = value;
};

const generatePrivateKey$1 = (key, data) =>
  crypto__default["default"].createHmac('sha512', key).update(JSON.stringify(data), 'utf8').digest('hex');

const checkTypeName = (target, type) => {
  if (target === null) return type === 'null';
  if (target === undefined) return type === 'undefined';
  const typeName = (target && target.constructor && target.constructor.name || typeof target).toLowerCase();
  return typeName === String(type).toLowerCase();
};

const isTypeOf = (value, type) => {
  const types = Array.isArray(type) ? type : [type];
  return types.some((candidate) => {
    if (typeof candidate === 'function') candidate = candidate.name;
    return checkTypeName(value, candidate);
  });
};

const isNullOrUndefined = (value) => value === null || value === undefined;

const getClientBody$1 = (config, inputs) => {
  const body = {};

  for (const input of Object.keys(config.body || {})) {
    const key = input.endsWith('$') ? input.slice(0, -1) : input;
    const required = input.endsWith('$');
    const value = pluckDeep(inputs, key);
    const type = config.body[input];

    if (isNullOrUndefined(value) || value === '') {
      if (required) {
        throw new Error(`Param: ${key} is required but not provided; please provide as needed`);
      }
      continue;
    }

    if (!isTypeOf(value, type)) {
      throw new TypeError(`Key: "${key}" has an invalid type; expected ${type.name || type}`);
    }

    setDeep(body, key, value);
  }

  return JSON.stringify(sortObjectAlphabetically(body));
};

var utils = {
  generatePrivateKey: generatePrivateKey$1,
  getClientBody: getClientBody$1,
  sortObjectAlphabetically,
};

const { generatePrivateKey, getClientBody } = utils;

const endpoints = Object.assign({}, checkout, inquiry, transfers);

const isEmpty = (value, defined) => {
  if (defined && isObject__default["default"](value)) {
    return !some__default["default"](value, (item) => item !== undefined);
  }
  return _isEmpty__default["default"](value);
};

const createApiFunction = (config) => {
  return function (params = {}) {
    if (!params || typeof params !== 'object' || Array.isArray(params)) {
      throw new TypeError('Argument: params must be an object');
    }

    let payloadObject = {};

    if (config.body !== null) {
      const inputs = Object.assign({}, config.default_body || {}, params);
      if (isEmpty(inputs, true)) {
        throw new TypeError('Argument: params must not be empty');
      }

      // getClientBody returns JSON text; parse it before sorting so both the
      // transmitted JSON and HMAC input use the same canonical object.
      const body = getClientBody(config, alphabetizeObjectKeys__default["default"](inputs));
      payloadObject = alphabetizeObjectKeys__default["default"](JSON.parse(body));
    }

    const payload = JSON.stringify(payloadObject);
    const requestConfig = {
      headers: {},
      body: payload,
    };

    if (config.authorization === 'SIGNATURE') {
      if (typeof this.privateKey !== 'string' || this.privateKey.length === 0) {
        throw new Error('A non-empty OPay private key is required for signature-authenticated requests');
      }
      requestConfig.headers.Authorization =
        `Bearer ${generatePrivateKey(this.privateKey, payloadObject)}`;
    }

    return this.httpClient[config.method](config.path, requestConfig);
  };
};

function OPayError(message) {
  this.name = 'OPayError';
  this.message = message || '';
}
OPayError.prototype = Error.prototype;

class OPay {
  constructor(publicKey, privateKey, merchantID, appEnv = 'development') {
    const environment = /^(?:development|local|dev)$/i;
    if (!publicKey || !merchantID) {
      throw new TypeError('OPay public key and merchant ID are required');
    }
    if (!['development', 'local', 'dev', 'sandbox', 'production', 'live'].includes(String(appEnv).toLowerCase())) {
      throw new TypeError('Unknown OPay environment. Use development/sandbox or production/live explicitly.');
    }

    this.privateKey = privateKey;
    this.base_url = {
      sandbox: 'https://sandbox-cashierapi.opayweb.com/api/v3/',
      production: 'https://cashierapi.opayweb.com/api/v3/',
    };

    const isSandbox = environment.test(appEnv) || String(appEnv).toLowerCase() === 'sandbox';
    this.httpClientOptions = {
      prefixUrl: isSandbox ? this.base_url.sandbox : this.base_url.production,
      headers: {
        'Cache-Control': 'no-cache',
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${publicKey}`,
        MerchantID: merchantID,
      },
      hooks: {
        onError: [
          (error) => {
            const responseBody = error.response && error.response.body;
            if (responseBody) {
              error.name = 'OPayError';
              error.message = `${responseBody.code}: ${responseBody.message} (${error.response.statusCode})`;
            }
            return error;
          },
        ],
        afterResponse: [
          (response) => {
            if (response.body && response.body.code !== '00000') {
              throw new OPayError(`${response.body.code}: ${response.body.message}`);
            }
            return response;
          },
        ],
      },
      responseType: 'json',
    };

    this.httpClient = got__default["default"].extend(this.httpClientOptions);
  }

  mergeClientOptions(options) {
    this.httpClient = this.httpClient.extend(options);
  }
}

for (const endpoint of Object.keys(endpoints)) {
  OPay.prototype[endpoint] = createApiFunction(endpoints[endpoint]);
}

var OPay_1 = OPay;

OPay_1.prototype.version = '1.0.4';

var opayNodejsSdk = OPay_1;

module.exports = opayNodejsSdk;

const got = require('got');
const _isEmpty = require('lodash.isempty');
const isObject = require('lodash.isobject');
const some = require('lodash.some');
const alphabetizeObjectKeys = require('alphabetize-object-keys');

const checkout = require('../apis/checkout');
const inquiry = require('../apis/inquiry');
const transfers = require('../apis/transfers');

const { generatePrivateKey, getClientBody } = require('../lib/utils');
const prepareWalletTransferRequest = require('../lib/prepare-wallet-transfer');

const endpoints = Object.assign({}, checkout, inquiry, transfers);

const isEmpty = (value, defined) => {
  if (defined && isObject(value)) {
    return !some(value, (item) => item !== undefined);
  }
  return _isEmpty(value);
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
      const body = getClientBody(config, alphabetizeObjectKeys(inputs));
      payloadObject = alphabetizeObjectKeys(JSON.parse(body));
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
    this.merchantID = merchantID;
    this.appEnv = String(appEnv).toLowerCase();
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

    this.httpClient = got.extend(this.httpClientOptions);
  }

  /** Prepare and sign a wallet-transfer request without sending it. */
  prepareWalletTransfer(params) {
    return prepareWalletTransferRequest({
      privateKey: this.privateKey,
      merchantID: this.merchantID,
      baseUrl: this.httpClientOptions.prefixUrl,
      params,
    });
  }

  mergeClientOptions(options) {
    this.httpClient = this.httpClient.extend(options);
  }
}

for (const endpoint of Object.keys(endpoints)) {
  OPay.prototype[endpoint] = createApiFunction(endpoints[endpoint]);
}

module.exports = OPay;

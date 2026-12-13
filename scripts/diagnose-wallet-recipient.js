'use strict';

// Read-only OPay wallet-recipient diagnostic.
// Calls /api/v3/info/user only; it never calls a transfer endpoint.
const https = require('https');

const required = ['OPAY_PUBLIC_KEY', 'OPAY_MERCHANT_ID', 'OPAY_RECIPIENT_PHONE'];
for (const name of required) {
  if (!process.env[name]) {
    console.error('Missing required environment variable:', name);
    process.exitCode = 1;
    return;
  }
}

const baseUrl = process.env.OPAY_SANDBOX_BASE_URL || 'https://sandbox-cashierapi.opayweb.com/api/v3/';
let endpoint;
try {
  endpoint = new URL('info/user', baseUrl.endsWith('/') ? baseUrl : baseUrl + '/');
} catch {
  console.error('OPAY_SANDBOX_BASE_URL is not a valid URL.');
  process.exitCode = 1;
  return;
}

if (endpoint.protocol !== 'https:') {
  console.error('Refusing to send OPay credentials over a non-HTTPS connection.');
  process.exitCode = 1;
  return;
}

const payload = JSON.stringify({ phoneNumber: process.env.OPAY_RECIPIENT_PHONE });
const req = https.request(endpoint, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${process.env.OPAY_PUBLIC_KEY}`,
    MerchantId: process.env.OPAY_MERCHANT_ID,
    'Content-Length': Buffer.byteLength(payload),
  },
  timeout: 15000,
}, (res) => {
  let raw = '';
  res.setEncoding('utf8');
  res.on('data', (chunk) => { raw += chunk; });
  res.on('end', () => {
    let result;
    try {
      result = JSON.parse(raw);
    } catch {
      console.error('OPay returned a non-JSON response. HTTP status:', res.statusCode);
      process.exitCode = 1;
      return;
    }

    // Deliberately print only the response code/message; never dump recipient data.
    console.log(JSON.stringify({
      httpStatus: res.statusCode,
      code: result.code ?? null,
      message: result.message ?? null,
      diagnostic: result.code === '00000'
        ? 'Recipient lookup accepted. This does NOT prove wallet-transfer permission.'
        : 'Recipient lookup rejected. Check merchant credentials/operator configuration and recipient details with OPay.',
      transferAttempted: false,
    }, null, 2));

    if (res.statusCode < 200 || res.statusCode >= 300 || result.code !== '00000') {
      process.exitCode = 1;
    }
  });
});

req.on('timeout', () => {
  req.destroy(new Error('Request timed out; no transfer was attempted. Do not retry any transfer based on this diagnostic.'));
});
req.on('error', (error) => {
  console.error('Read-only recipient diagnostic failed:', error.message);
  process.exitCode = 1;
});
req.end(payload);

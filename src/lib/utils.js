const sortBy = require('lodash.sortby');
const getKeys = require('lodash.keys');
const forEach = require('lodash.foreach');
const crypto = require('crypto');

const sortObjectAlphabetically = (map) => {
  const keys = sortBy(getKeys(map), (a) => a);
  const newmap = {};
  forEach(keys, (key) => {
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

const generatePrivateKey = (key, data) =>
  crypto.createHmac('sha512', key).update(JSON.stringify(data), 'utf8').digest('hex');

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

const getClientBody = (config, inputs) => {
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

module.exports = {
  generatePrivateKey,
  getClientBody,
  sortObjectAlphabetically,
};

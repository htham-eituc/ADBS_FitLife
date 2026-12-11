function isPositiveId(value) {
  return Number.isInteger(value) && value > 0 && value <= 2147483647;
}

function isQuantity(value) {
  return Number.isInteger(value) && value >= 0 && value <= 2147483647;
}

function isMoney(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return false;
  }

  const cents = Math.round(value * 100);
  return Number.isSafeInteger(cents) && Math.abs(value * 100 - cents) < 0.000001;
}

function isObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isText(value, maximumLength) {
  return typeof value === 'string' && !!value.trim() && value.length <= maximumLength;
}

module.exports = { isPositiveId, isQuantity, isMoney, isObject, isText };

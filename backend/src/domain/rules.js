// DOMAIN: бізнес-правила щодо вимог до водія.
const MIN_AGE = { ebike: 14, emoped: 16 };

const minDriverAgeFor = (type) => MIN_AGE[type] ?? 16;

// Посвідчення потрібне, якщо потужність мотора перевищує поріг (задається в конфігу).
const requiresLicense = (powerWatts, thresholdW) => powerWatts > thresholdW;

module.exports = { minDriverAgeFor, requiresLicense };

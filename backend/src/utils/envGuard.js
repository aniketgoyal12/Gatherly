/**
 * Validates critical runtime environment configuration on startup and provides
 * fail-closed secret accessors in production while keeping local dev/test ergonomic.
 */

const PLACEHOLDER_VALUES = new Set([
  '',
  'placeholder',
  'rzp_test_placeholder',
  'rzp_test_placeholderKeyId123',
  'placeholderRazorpaySecretKey456',
  'placeholderWebhookSecret789',
  'gatherly_default_jwt_access_secret_32chars',
  'gatherly_default_jwt_refresh_secret_64chars',
  'gatherly_default_qr_hmac_secret_32',
]);

export const isProduction = () => process.env.NODE_ENV === 'production';

export const getSecretOrFallback = (envKey, devFallback) => {
  const val = process.env[envKey];
  if (isProduction()) {
    if (!val || PLACEHOLDER_VALUES.has(val.trim())) {
      throw new Error(
        `[Security Startup Guard] Missing or placeholder '${envKey}' in production environment.`
      );
    }
    return val;
  }
  return val || devFallback;
};

export const assertProductionEnv = () => {
  if (!isProduction()) return;

  const requiredKeys = [
    'MONGO_URI',
    'JWT_ACCESS_SECRET',
    'JWT_REFRESH_SECRET',
    'QR_HMAC_SECRET',
    'RAZORPAY_KEY_ID',
    'RAZORPAY_KEY_SECRET',
    'RAZORPAY_WEBHOOK_SECRET',
  ];

  const missingOrUnsafe = requiredKeys.filter((k) => {
    const val = process.env[k];
    return !val || PLACEHOLDER_VALUES.has(val.trim());
  });

  if (missingOrUnsafe.length > 0) {
    throw new Error(
      `[Security Startup Guard] Refusing production startup; unset/placeholder keys: ${missingOrUnsafe.join(', ')}`
    );
  }
};

export default {
  isProduction,
  getSecretOrFallback,
  assertProductionEnv,
};

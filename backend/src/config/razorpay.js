import crypto from 'crypto';
import { getSecretOrFallback, isProduction } from '../utils/envGuard.js';

export const getRazorpayConfig = () => {
  return {
    keyId: getSecretOrFallback('RAZORPAY_KEY_ID', 'rzp_test_placeholderKeyId123'),
    keySecret: getSecretOrFallback('RAZORPAY_KEY_SECRET', 'placeholderRazorpaySecretKey456'),
    webhookSecret: getSecretOrFallback('RAZORPAY_WEBHOOK_SECRET', 'placeholderWebhookSecret789'),
  };
};

const safeHexEqual = (expectedHex, providedHex) => {
  if (!expectedHex || !providedHex || typeof providedHex !== 'string') return false;
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const providedBuf = Buffer.from(providedHex, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
};

/**
 * Verify Razorpay payment signature from client checkout modal (timing-safe)
 */
export const verifyPaymentSignature = ({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) => {
  const { keySecret } = getRazorpayConfig();
  const generatedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  return safeHexEqual(generatedSignature, razorpaySignature);
};

/**
 * Verify Razorpay webhook signature (X-Razorpay-Signature, timing-safe)
 */
export const verifyWebhookSignature = (rawBody, signature) => {
  if (!rawBody || !signature) return false;
  const { webhookSecret } = getRazorpayConfig();
  const generatedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(typeof rawBody === 'string' || Buffer.isBuffer(rawBody) ? rawBody : JSON.stringify(rawBody))
    .digest('hex');

  return safeHexEqual(generatedSignature, signature);
};

/**
 * Create a Razorpay Order via REST API
 */
export const createOrder = async ({ amount, currency = 'INR', receipt }) => {
  const { keyId, keySecret } = getRazorpayConfig();

  try {
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify({
        amount: Math.round(amount * 100), // paise
        currency,
        receipt: receipt || `rcpt_${Date.now()}`,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.description || 'Razorpay order creation failed');
    }
    return data;
  } catch (err) {
    if (isProduction()) {
      throw new Error(`Payment gateway order creation failed: ${err.message}`);
    }
    // Non-production dev fallback when real Razorpay keys are absent
    console.warn(`[Razorpay] Warning: Gateway call failed (${err.message}). Using local test order ID.`);
    return {
      id: `order_mock_${Date.now()}`,
      entity: 'order',
      amount: Math.round(amount * 100),
      amount_paid: 0,
      amount_due: Math.round(amount * 100),
      currency,
      receipt,
      status: 'created',
      mock: true,
    };
  }
};

/**
 * Issue a refund through Razorpay REST API (falls back to mock in non-prod dev mode)
 */
export const createRefund = async ({ paymentId, amountPaise, notes = {} }) => {
  const { keyId, keySecret } = getRazorpayConfig();

  if (!paymentId || String(paymentId).startsWith('pay_mock_') || String(paymentId).startsWith('pay_wh_')) {
    if (isProduction()) {
      throw new Error('Cannot refund simulated gateway payment ID in production.');
    }
    return {
      id: `rfnd_mock_${Date.now()}`,
      entity: 'refund',
      payment_id: paymentId || 'mock_payment',
      amount: amountPaise || 0,
      status: 'processed',
      mock: true,
    };
  }

  try {
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const body = { notes };
    if (amountPaise && amountPaise > 0) {
      body.amount = Math.round(amountPaise);
    }

    const response = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.description || 'Razorpay refund initiation failed');
    }
    return data;
  } catch (err) {
    if (isProduction()) {
      throw new Error(`Payment gateway refund failed: ${err.message}`);
    }
    console.warn(`[Razorpay] Warning: Refund call failed (${err.message}). Using local test refund ID.`);
    return {
      id: `rfnd_mock_${Date.now()}`,
      entity: 'refund',
      payment_id: paymentId,
      amount: amountPaise || 0,
      status: 'processed',
      mock: true,
    };
  }
};

export default {
  getRazorpayConfig,
  verifyPaymentSignature,
  verifyWebhookSignature,
  createOrder,
  createRefund,
};

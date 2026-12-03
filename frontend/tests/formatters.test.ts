import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  areMilestonesValid,
  calculateItemizedTotal,
  calculateMilestoneSum,
  computeGrossWithGst,
  formatDateShort,
  formatINR,
  isRequestCanceled,
} from '../src/utils/formatters.ts';

describe('formatters and tender calculations', () => {
  it('formats INR amounts with Indian grouping separators and safe fallbacks', () => {
    assert.equal(formatINR(250000), '₹2,50,000');
    assert.equal(formatINR(0), '₹0');
    assert.equal(formatINR(null, 'N/A'), 'N/A');
    assert.equal(formatINR(undefined), '₹0');
  });

  it('formats dates safely and rejects invalid timestamps', () => {
    assert.equal(formatDateShort(null), 'TBA');
    assert.equal(formatDateShort('not-a-date'), 'TBA');
    assert.match(formatDateShort('2026-12-15T10:00:00.000Z'), /Dec/);
  });

  it('sums itemized lot quotes and computes GST gross cleanly', () => {
    const net = calculateItemizedTotal([
      { quotedPrice: 120000 },
      { quotedPrice: 80000 },
      { quotedPrice: -500 },
    ]);
    assert.equal(net, 200000);
    assert.equal(computeGrossWithGst(net, 18), 236000);
    assert.equal(computeGrossWithGst(10000, 0), 10000);
  });

  it('enforces the 100% payment milestone split invariant', () => {
    assert.equal(calculateMilestoneSum([{ percentage: 30 }, { percentage: 40 }, { percentage: 30 }]), 100);
    assert.equal(areMilestonesValid([{ percentage: 30 }, { percentage: 40 }, { percentage: 30 }]), true);
    assert.equal(
      areMilestonesValid([{ percentage: 33.33 }, { percentage: 33.33 }, { percentage: 33.34 }]),
      true
    );
    assert.equal(areMilestonesValid([{ percentage: 50 }, { percentage: 40 }]), false);
    assert.equal(areMilestonesValid([{ percentage: 100 }, { percentage: 0 }]), false);
    assert.equal(areMilestonesValid([]), false);
  });

  it('detects aborted HTTP errors consistently', () => {
    assert.equal(isRequestCanceled({ code: 'ERR_CANCELED' }), true);
    assert.equal(isRequestCanceled({ name: 'AbortError' }), true);
    assert.equal(isRequestCanceled({ name: 'CanceledError' }), true);
    assert.equal(isRequestCanceled(new Error('Network timeout')), false);
  });
});

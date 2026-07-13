import { describe, expect, it } from 'vitest';
import { computeAuthenticity, genuineTextScore } from './authenticity.js';

describe('authenticity scoring', () => {
  it('ranks a genuine text-only post highly', () => {
    const score = computeAuthenticity({
      text: 'Got lost in Lisbon today and it turned into the best afternoon.',
      imageUrl: null,
      hasFilter: false,
    });
    expect(score).toBeGreaterThan(0.85);
  });

  it('penalizes a filtered, hashtag-stuffed, spammy promo post', () => {
    const genuine = computeAuthenticity({
      text: 'Quiet evening cooking dinner with friends.',
      imageUrl: null,
      hasFilter: false,
    });
    const spam = computeAuthenticity({
      text: 'BUY NOW!!! 🔥🔥🔥 #ad #sponsored #deal #sale http://spam.example',
      imageUrl: 'https://img.example/promo.jpg',
      hasFilter: true,
    });
    expect(spam).toBeLessThan(genuine);
    expect(spam).toBeLessThan(0.4);
  });

  it('genuineTextScore penalizes all-caps and short low-effort text', () => {
    expect(genuineTextScore('THIS IS ALL SHOUTING TEXT')).toBeLessThan(
      genuineTextScore('a calm, normal sentence about my day'),
    );
    expect(genuineTextScore('hi')).toBeLessThan(1);
  });

  it('always returns a value in [0,1]', () => {
    const score = computeAuthenticity({ text: '#'.repeat(50), imageUrl: 'x', hasFilter: true });
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });
});

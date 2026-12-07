'use strict';

/**
 * Unit tests for the shared "add both to cart" decision logic.
 * Run: node --test tests/  (or: node tests/complementary-core.test.cjs)
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildAddItems, lineForVariant } = require('../assets/complementary-core.js');

const MAIN = 1111;
const COMP = 2222;

function cartWith(items) {
  return { items, item_count: items.reduce((n, i) => n + i.quantity, 0), total_price: 0 };
}

test('empty cart: adds main (with chosen quantity) first, then complement', () => {
  const items = buildAddItems(cartWith([]), MAIN, COMP, 3);
  assert.deepEqual(items, [
    { id: MAIN, quantity: 3 },
    { id: COMP, quantity: 1 },
  ]);
});

test('main already in cart: adds ONLY the complement (no stacked main quantity)', () => {
  const cart = cartWith([{ variant_id: MAIN, quantity: 2 }]);
  const items = buildAddItems(cart, MAIN, COMP, 3);
  assert.deepEqual(items, [{ id: COMP, quantity: 1 }]);
});

test('complement already in cart: still returns it (add.js merges the line — desired UX)', () => {
  const cart = cartWith([
    { variant_id: MAIN, quantity: 1 },
    { variant_id: COMP, quantity: 1 },
  ]);
  const items = buildAddItems(cart, MAIN, COMP, 1);
  assert.deepEqual(items, [{ id: COMP, quantity: 1 }]);
});

test('quantity garbage (0, negative, NaN, undefined) falls back to 1', () => {
  for (const bad of [0, -4, NaN, undefined, null, 'abc']) {
    const items = buildAddItems(cartWith([]), MAIN, COMP, bad);
    assert.equal(items[0].quantity, 1, `quantity ${bad} should normalize to 1`);
  }
});

test('fractional quantity is floored (manual typing "2.5")', () => {
  const items = buildAddItems(cartWith([]), MAIN, COMP, 2.5);
  assert.equal(items[0].quantity, 2);
});

test('numeric string quantity is accepted', () => {
  const items = buildAddItems(cartWith([]), MAIN, COMP, '3');
  assert.equal(items[0].quantity, 3);
});

test('lineForVariant: null-safe on missing cart / empty items', () => {
  assert.equal(lineForVariant(null, MAIN), null);
  assert.equal(lineForVariant({ items: [] }, MAIN), null);
  assert.equal(lineForVariant({}, MAIN), null);
});

test('lineForVariant: matches the right variant among others', () => {
  const line = { variant_id: COMP, quantity: 2 };
  const cart = cartWith([{ variant_id: MAIN, quantity: 1 }, line]);
  assert.equal(lineForVariant(cart, COMP), line);
  assert.equal(lineForVariant(cart, 9999), null);
});

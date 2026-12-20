const { test } = require('node:test');
const assert = require('node:assert/strict');
const { MUSIC_SPEED, stateFor, withTab, withoutTab, targetSpeed } = require('../../lib/music-tab.js');

const OFF = { music: false, keepPlaying: false };

test('music speed is 1x', () => {
  assert.equal(MUSIC_SPEED, 1);
});

test('an unknown tab or a broken map reads as off', () => {
  assert.deepEqual(stateFor({}, 5), OFF);
  assert.deepEqual(stateFor(null, 5), OFF);
  assert.deepEqual(stateFor('x', 5), OFF);
  assert.deepEqual(stateFor({ 5: 'junk' }, 5), { music: true, keepPlaying: false });
});

test('withTab stores a music tab with keep playing', () => {
  const map = withTab({}, 5, { music: true, keepPlaying: true });
  assert.deepEqual(map, { 5: { keepPlaying: true } });
  assert.deepEqual(stateFor(map, 5), { music: true, keepPlaying: true });
});

test('turning music off deletes the tab and its keep playing', () => {
  assert.deepEqual(withTab({ 5: { keepPlaying: true } }, 5, { music: false, keepPlaying: true }), {});
});

test('keep playing defaults to off', () => {
  assert.deepEqual(withTab({}, 5, { music: true }), { 5: { keepPlaying: false } });
});

test('withTab and withoutTab never change the given map', () => {
  const map = { 5: { keepPlaying: false }, 6: { keepPlaying: true } };
  const before = structuredClone(map);
  withTab(map, 7, { music: true, keepPlaying: true });
  withTab(map, 5, { music: false });
  withoutTab(map, 6);
  assert.deepEqual(map, before);
});

test('withoutTab removes only that tab', () => {
  assert.deepEqual(withoutTab({ 5: { keepPlaying: false }, 6: { keepPlaying: true } }, 5), { 6: { keepPlaying: true } });
});

test('targetSpeed is 1x in a music tab and the normal speed elsewhere', () => {
  assert.equal(targetSpeed(1.5, { music: true }), 1);
  assert.equal(targetSpeed(1.5, { music: false }), 1.5);
});

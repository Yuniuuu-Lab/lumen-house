import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, validate, safeCurtain, connected } from '../src/core/config.js';
import { spaces, devices, scenes, known } from '../src/core/plan.js';
import { describe, readHome, interpret } from '../src/core/states.js';
import { sample, simulate } from '../src/core/demo.js';

const mode = 'home_assistant';
const entities = { ceiling: 'light.lumen_example_main', linen: 'cover.lumen_example_fabric' };
test('demo by default, HA needs an explicit boolean opt-in', () => {
  assert.equal(validate(defaults).mode, 'demo');
  assert.equal(validate({ mode, entities }).controls, false);
  assert.throws(() => validate({ mode, controls: 'true' }));
  assert.throws(() => validate({ mode, controls: 1 }));
  assert.throws(() => validate({ mode: 'demo', entities }));
  assert.throws(() => validate({ controls: true }));
  assert.throws(() => validate({ mode: 'automatic' }));
});
test('invalid, repeated, cross-domain and wildcard assignments are rejected', () => {
  for (const binding of [
    { ceiling: entities.linen },
    { ceiling: 'light.all' },
    { ceiling: 'light.none' },
    { ceiling: 'light.' },
    { ceiling: 'light.lumen_example_one,light.lumen_example_two' },
    { ceiling: 'light.*' },
    { unknown_slot: entities.ceiling },
    { ceiling: 123 },
    { ceiling: [entities.ceiling] },
    { ceiling: entities.ceiling, reading: entities.ceiling },
    { meal: 'script.lumen_example_action' },
    { screen: 'camera.lumen_example_view' },
    { shade: 'lock.lumen_example_entry' },
    { ceiling: 'light.' + 'a'.repeat(270) },
  ])
    assert.throws(() => validate({ mode, entities: binding }));
  assert.throws(() => validate({ mode, entities: null }));
  assert.throws(() => validate({ mode, locked: ['nonexistent'] }));
  assert.throws(() => validate({ mode, locked: true }));
});
test('config snapshot cannot be changed by mutating external data', () => {
  const ids = { ...entities },
    locked = ['ceiling'];
  const cfg = validate({ mode, entities: ids, locked });
  ids.ceiling = ids.linen;
  locked.pop();
  assert.equal(cfg.entities.ceiling, entities.ceiling);
  assert.deepEqual(cfg.locked, ['ceiling']);
  assert.throws(() => {
    cfg.entities.ceiling = '';
  });
});
test('layout choices and zone references are valid', () => {
  assert.equal(known.size, devices.length + scenes.length);
  assert.equal(spaces.length, 6);
  assert.equal(new Set(spaces.map((s) => s.key)).size, 6);
  for (const d of devices) {
    const z = spaces.find((s) => s.key === d.space);
    const [x, , y] = d.pin,
      [l, t, r, b] = z.bounds;
    assert.ok(x >= l && x <= r && y >= t && y <= b, d.key);
    assert.equal(validate({ room: z.key }).room, z.key);
  }
  for (const name of ['room', 'daylight', 'layout', 'view'])
    assert.throws(() => validate({ [name]: 'bogus' }));
});
test('no guessing from friendly names, other entities or disconnections', () => {
  const cfg = validate({ mode, entities, controls: true });
  const odd = { states: { other: { state: 'on', attributes: { friendly_name: '客厅主灯' } } } };
  assert.equal(readHome(cfg, odd).ceiling.status, '未找到');
  assert.equal(readHome(cfg, null).linen.status, '未连接');
  assert.equal(readHome(cfg, odd).pendant.status, '未绑定');
  assert.equal(connected({ ...odd, connection: { connected: false } }), false);
  assert.equal(connected({ ...odd, connected: false }), false);
  const mock = { states: { [entities.ceiling]: { state: 'on' } }, callService() {} };
  assert.deepEqual(readHome(cfg, mock).ceiling.ops, ['off']);
  assert.deepEqual(readHome(validate({ mode, entities }), mock).ceiling.ops, []);
  assert.deepEqual(
    readHome(validate({ mode, entities, controls: true, locked: ['ceiling'] }), mock).ceiling.ops,
    [],
  );
});
test('lights use only supported capabilities, including on/off-only fixtures', () => {
  assert.deepEqual(interpret('light', { state: 'on' }, true).ops, ['off']);
  const attrs = {
    supported_color_modes: ['color_temp'],
    min_color_temp_kelvin: 2400,
    max_color_temp_kelvin: 5000,
    brightness: 128,
    color_temp_kelvin: 3100,
  };
  const s = interpret('light', { state: 'on', attributes: attrs }, true);
  assert.deepEqual(s.ops, ['off', 'level', 'kelvin']);
  assert.equal(describe(s, 'light'), '50%');
  assert.equal(s.kelvin, 3100);
  attrs.max_color_temp_kelvin = 2000;
  assert.deepEqual(interpret('light', { state: 'on', attributes: attrs }, true).ops, ['off', 'level']);
  assert.deepEqual(interpret('light', { state: 'off', attributes: attrs }, true).ops, ['on']);
  for (const state of ['unknown', 'unavailable', 'bad'])
    assert.deepEqual(interpret('light', { state }, true).ops, []);
});
test('sensitive cover classes and absent position reports fail safely', () => {
  for (const device_class of ['garage', 'gate', 'door', 'window', 'awning', 'shutter', undefined]) {
    assert.equal(safeCurtain({ device_class }), false);
    assert.equal(
      interpret('cover', { state: 'open', attributes: { device_class, supported_features: 15 } }, true)
        .available,
      false,
    );
  }
  for (const device_class of ['shade', 'blind', 'curtain']) {
    const attributes = { device_class, supported_features: 15 };
    const s = interpret('cover', { state: 'open', attributes }, true);
    assert.equal(s.position, null);
    assert.deepEqual(s.ops, ['open', 'close', 'stop']);
    attributes.current_position = 0;
    const t = interpret('cover', { state: 'closed', attributes }, true);
    assert.equal(t.position, 0);
    assert.ok(t.ops.includes('position'));
    attributes.current_position = 127;
    assert.equal(interpret('cover', { state: 'open', attributes }, true).position, null);
  }
});
test('media and scenes expose no invented controls', () => {
  const attrs = { supported_features: 1 | 8 };
  assert.deepEqual(interpret('media_player', { state: 'playing', attributes: attrs }, true).ops, [
    'pause',
  ]);
  attrs.is_volume_muted = false;
  assert.deepEqual(interpret('media_player', { state: 'playing', attributes: attrs }, true).ops, [
    'pause',
    'mute',
  ]);
  assert.deepEqual(interpret('media_player', { state: 'paused', attributes: attrs }, true).ops, [
    'mute',
  ]);
  assert.deepEqual(interpret('scene', { state: 'unavailable' }, true).ops, []);
  assert.deepEqual(interpret('scene', { state: 'unknown' }, true).ops, ['run']);
});
test('scene presets stay in demo memory and only modify the intended lights', () => {
  const s = sample(),
    initial = sample();
  simulate(s, 'meal', 'run');
  for (const key of ['pendant', 'counter']) {
    assert.equal(s[key].kelvin, 2700);
    assert.equal(s[key].on, initial[key].on);
    assert.equal(s[key].level, initial[key].level);
  }
  assert.deepEqual(s.ceiling, initial.ceiling);
  simulate(s, 'soft', 'run');
  for (const key of ['ceiling', 'reading']) {
    assert.equal(s[key].kelvin, 2700);
    assert.equal(s[key].level, 70);
    assert.equal(s[key].on, true);
  }
  simulate(s, 'focus', 'run');
  assert.equal(s.desk.kelvin, 4000);
  simulate(s, 'linen', 'close');
  assert.equal(s.linen.position, 0);
  assert.equal(s.linen.travel, 'closed');
  assert.deepEqual(s.shade, initial.shade);
  assert.deepEqual(sample(), initial);
});

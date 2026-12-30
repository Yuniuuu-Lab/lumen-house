import { test } from 'node:test';
import assert from 'node:assert/strict';
import { observed, prepare, Requests } from '../src/core/actions.js';
import { validate } from '../src/core/config.js';
import { readHome } from '../src/core/states.js';

function fixture() {
  const ids = {
    ceiling: 'light.lumen_example_main',
    shade: 'cover.lumen_example_shade',
    screen: 'media_player.lumen_example_media',
    meal: 'scene.lumen_example_meal',
  };
  const cfg = validate({ mode: 'home_assistant', entities: ids, controls: true });
  const light = {
    state: 'on',
    attributes: {
      supported_color_modes: ['color_temp'],
      brightness: 80,
      color_temp_kelvin: 3300,
      min_color_temp_kelvin: 2700,
      max_color_temp_kelvin: 5000,
    },
  };
  const blind = {
    state: 'open',
    attributes: { supported_features: 15, current_position: 72, device_class: 'shade' },
  };
  const player = {
    state: 'playing',
    attributes: { supported_features: 1 | 8 | 16384, is_volume_muted: false },
  };
  const calls = [],
    events = [];
  const states = {
    [ids.ceiling]: light,
    [ids.shade]: blind,
    [ids.screen]: player,
    [ids.meal]: { state: 'unknown' },
  };
  const hass = {
    states,
    callService(...args) {
      calls.push(args);
      return Promise.resolve();
    },
  };
  const timers = new Map();
  let counter = 0;
  const req = new Requests((key, txt) => events.push([key, txt]), {
    setTimeout(fn, delay) {
      const id = ++counter;
      timers.set(id, { fn, delay });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
  });
  return { ids, cfg, hass, light, blind, player, calls, events, timers, req };
}
test('single domain, single explicit entity, no extra payload', () => {
  const { cfg, hass, calls, req, ids } = fixture();
  for (const [key, op, value, service, payload] of [
    ['ceiling', 'off', null, 'turn_off', {}],
    ['ceiling', 'level', 67, 'turn_on', { brightness_pct: 67 }],
    ['ceiling', 'kelvin', 2700, 'turn_on', { color_temp_kelvin: 2700 }],
    ['shade', 'close', null, 'close_cover', {}],
    ['shade', 'position', 0, 'set_cover_position', { position: 0 }],
    ['shade', 'stop', null, 'stop_cover', {}],
    ['screen', 'pause', null, 'media_pause', {}],
    ['screen', 'mute', null, 'volume_mute', { is_volume_muted: true }],
    ['meal', 'run', true, 'turn_on', {}],
  ]) {
    assert.ok(req.send(cfg, hass, key, op, value));
    assert.deepEqual(calls.pop(), [
      ids[key].split('.')[0],
      service,
      payload,
      { entity_id: ids[key] },
      false,
    ]);
    req.close();
  }
});
test('dispatch revalidates state, types, authorization and bounds', () => {
  const { cfg, hass, blind, light, calls } = fixture();
  for (const v of [0, -1, 101, 91.2, '95', NaN, Infinity, null, false, {}, []])
    assert.throws(() => prepare(cfg, hass, 'ceiling', 'level', v));
  for (const v of [2600, 5100, 2.8, '2700', NaN])
    assert.throws(() => prepare(cfg, hass, 'ceiling', 'kelvin', v));
  for (const v of [-1, 101, 22.6, '0']) assert.throws(() => prepare(cfg, hass, 'shade', 'position', v));
  assert.throws(() => prepare(cfg, hass, 'meal', 'run'));
  assert.throws(() => prepare(cfg, hass, 'ceiling', 'open'));
  assert.throws(() => prepare(cfg, hass, 'ceiling', 'toggle'));
  assert.throws(() => prepare(cfg, hass, '__proto__', 'off'));
  assert.throws(() => prepare(cfg, { ...hass, connected: false }, 'ceiling', 'off'));
  assert.throws(() => prepare({ ...cfg, controls: false }, hass, 'ceiling', 'off'));
  assert.throws(() => prepare({ ...cfg, locked: ['ceiling'] }, hass, 'ceiling', 'off'));
  blind.attributes.device_class = 'door';
  assert.throws(() => prepare(cfg, hass, 'shade', 'close'));
  light.state = 'unavailable';
  assert.throws(() => prepare(cfg, hass, 'ceiling', 'off'));
  assert.deepEqual(calls, []);
});
test('accepted does not mean moved; duplicate suppression and timeout do not retry', async () => {
  const { cfg, hass, blind, req, calls, events, timers } = fixture();
  assert.ok(req.send(cfg, hass, 'shade', 'position', 83));
  await Promise.resolve();
  assert.match(events.at(-1)[1], /已接收/);
  assert.equal(req.send(cfg, hass, 'shade', 'position', 83), false);
  req.sync(readHome(cfg, hass));
  assert.equal(req.has('shade'), true);
  blind.attributes.current_position = 52;
  req.sync(readHome(cfg, hass));
  assert.equal(req.has('shade'), true);
  const [{ fn, delay }] = timers.values();
  assert.equal(delay, 35000);
  fn();
  assert.match(events.at(-1)[1], /未确认/);
  assert.equal(req.has('shade'), false);
  assert.equal(calls.length, 1);
  assert.equal(timers.size, 0);
});
test('STOP pre-empts moving requests, stale promises cannot clear a new operation', async () => {
  const { cfg, hass, blind, req, calls, events, timers } = fixture();
  let fail;
  hass.callService = (...params) => {
    calls.push(params);
    return new Promise((_, reject) => {
      fail = reject;
    });
  };
  req.send(cfg, hass, 'shade', 'close');
  const stale = fail;
  blind.state = 'closing';
  assert.ok(req.send(cfg, hass, 'shade', 'stop'));
  stale(new Error('internal'));
  await Promise.resolve();
  assert.equal(req.has('shade'), true);
  assert.equal(timers.size, 1);
  blind.state = 'open';
  req.sync(readHome(cfg, hass));
  assert.equal(req.has('shade'), false);
  assert.match(events.at(-1)[1], /新状态/);
  assert.equal(calls.length, 2);
});
test('assumed state and media power loss cannot masquerade as confirmation', () => {
  const { cfg, hass, blind, player } = fixture();
  const p = prepare(cfg, hass, 'shade', 'position', 66);
  blind.attributes.current_position = 66;
  blind.attributes.assumed_state = true;
  assert.equal(observed(p, readHome(cfg, hass).shade), false);
  blind.attributes.assumed_state = false;
  assert.equal(observed(p, readHome(cfg, hass).shade), true);
  const a = prepare(cfg, hass, 'screen', 'pause');
  player.state = 'off';
  assert.equal(observed(a, readHome(cfg, hass).screen), false);
  player.state = 'paused';
  assert.equal(observed(a, readHome(cfg, hass).screen), true);
});
test('simultaneous requests remain independent; scene acknowledgement is labelled', async () => {
  const { cfg, hass, light, req, timers, events } = fixture();
  req.send(cfg, hass, 'ceiling', 'level', 81);
  req.send(cfg, hass, 'meal', 'run', true);
  await Promise.resolve();
  assert.equal(req.has('meal'), false);
  assert.match(events.at(-1)[1], /场景/);
  assert.equal(req.has('ceiling'), true);
  assert.equal(timers.size, 1);
  light.attributes.brightness = 207;
  req.sync(readHome(cfg, hass));
  assert.equal(req.has('ceiling'), false);
  assert.equal(timers.size, 0);
});
test('rejection and teardown keep errors private and release all timers', async () => {
  const { cfg, hass, req, timers, events } = fixture();
  hass.callService = () => Promise.reject(new Error('private fault'));
  req.send(cfg, hass, 'shade', 'close');
  await Promise.resolve();
  assert.match(events.at(-1)[1], /失败/);
  assert.doesNotMatch(JSON.stringify(events), /private fault/);
  req.send(cfg, hass, 'ceiling', 'off');
  req.close();
  const old = events.length;
  await Promise.resolve();
  assert.equal(events.length, old);
  assert.equal(timers.size, 0);
});

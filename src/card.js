import { defaults, validate, connected } from './core/config.js';
import { spaces, devices, known, scenes } from './core/plan.js';
import { sample, simulate } from './core/demo.js';
import { readHome } from './core/states.js';
import { Requests } from './core/actions.js';
import { mapPoint, arrange } from './view/pins.js';
import { frame, row, guidance } from './view/templates.js';
import { Viewer } from './view/viewer.js';
import { icon } from './view/icons.js';
import './editor.js';
import layout from './view/layout.css';
import mobile from './view/mobile.css';

const press = (el, v) => el.setAttribute('aria-pressed', String(!!v));
const lighting = ['day', 'evening', 'night'];
const layers = ['areas', 'bulbs', 'clean'];
const views = ['isometric', 'plan'];
const title = { day: '日间', evening: '黄昏', night: '夜间' };
const setLabel = (el, txt) => {
  if (el.textContent !== txt) el.textContent = txt;
};

export class LumenHouse extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.find = (selector) => this.root.querySelector(selector);
    this.all = (selector) => this.root.querySelectorAll(selector);
  }
  static getStubConfig() {
    return { ...defaults };
  }
  static getConfigElement() {
    return document.createElement('lumen-house-editor');
  }
  getCardSize() {
    return 15;
  }
  setConfig(value) {
    this.teardown();
    this.cfg = null;
    this.cfg = validate(value);
    if (this.isConnected) this.start();
  }
  set hass(value) {
    this.hostState = value;
    if (this.abort && !this.demo) this.refresh();
  }
  connectedCallback() {
    if (this.cfg && !this.abort) this.start();
  }
  disconnectedCallback() {
    // Some dashboard containers move connected elements in the same microtask.
    queueMicrotask(() => {
      if (!this.isConnected) {
        this.teardown();
        this.hostState = null;
      }
    });
  }
  teardown() {
    this.abort?.abort();
    this.abort = null;
    this.requests?.close();
    this.requests = null;
    this.viewer?.close();
    this.viewer = null;
    this.flatObserver?.disconnect();
    this.flatObserver = null;
    this.pendingScene = null;
    this.editing = null;
    clearTimeout(this.toastTimer);
    this.root.replaceChildren();
  }
  start() {
    this.abort = new AbortController();
    const { signal } = this.abort;
    this.demo = this.cfg.mode === 'demo';
    this.layer = 'areas';
    this.room = this.cfg.room;
    this.selected = devices.find((d) => d.space === this.room)?.key;
    this.time = this.cfg.daylight;
    this.lastLight = null;
    this.online = null;
    this.data = this.demo ? sample() : readHome(this.cfg, this.hostState);
    this.requests = new Requests((key, txt) => {
      this.toast(known.get(key).name + ' · ' + txt);
      this.paint();
    });
    this.root.innerHTML = '<style>' + layout + mobile + '</style>' + frame(this.cfg);
    this.root.addEventListener('click', (e) => this.click(e), { signal });
    this.root.addEventListener('input', (e) => this.input(e), { signal });
    this.root.addEventListener('change', (e) => this.commit(e), { signal });
    this.root.addEventListener(
      'pointerdown',
      (e) => {
        this.down = { x: e.clientX, y: e.clientY, id: e.pointerId };
        if (e.target.matches('input[type=range]')) this.editing = e.target;
      },
      { signal },
    );
    const release = () => {
      this.editing = null;
      this.paint();
    };
    this.root.addEventListener('pointercancel', release, { signal });
    this.root.addEventListener(
      'pointerup',
      () => {
        if (this.editing)
          requestAnimationFrame(() => {
            if (!signal.aborted) release();
          });
      },
      { signal },
    );
    this.find('dialog').addEventListener(
      'close',
      () => {
        this.pendingScene = null;
      },
      { signal },
    );
    this.paint();
    const canvas = this.find('canvas');
    try {
      this.viewer = new Viewer(canvas, {
        onLayout: (project, viewer) => {
          this.renderPins(project);
          this.syncTools(viewer);
        },
        onSpace: (key) => this.go(key),
        onLoss: () => this.fallback(),
        signal,
      });
      this.viewer.reset(this.cfg.view);
      this.viewer.sunlight(this.time);
      this.viewer.update(this.data);
    } catch {
      this.fallback();
    }
  }
  fallback() {
    if (!this.abort || this.flatObserver) return;
    this.viewer?.close();
    this.viewer = null;
    this.find('canvas').hidden = true;
    this.find('.fallback').hidden = false;
    this.flatObserver = new ResizeObserver(() => this.place());
    this.flatObserver.observe(this.find('.viewport'));
    this.place();
    this.syncTools();
  }
  renderPins(project) {
    arrange(this.root, project, this.layer, this.room, this.selected);
  }
  place() {
    const viewport = this.find('.viewport');
    if (this.viewer?.size) this.renderPins((p) => this.viewer.project(p));
    else this.renderPins(mapPoint(viewport.clientWidth, viewport.clientHeight));
  }
  syncTools(viewer = this.viewer) {
    if (!this.abort) return;
    const tool = (op) => this.find(`[data-do="${op}"]`);
    const mode = viewer?.view || 'plan';
    for (const k of [...views, ...lighting, ...layers])
      press(tool(k), [mode, this.layer, this.time].includes(k));
    for (const k of ['minus', 'plus', 'reset', 'focus', ...views]) tool(k).disabled = !viewer;
    if (viewer) {
      tool('minus').disabled = viewer.zoom <= 1;
      tool('plus').disabled = viewer.zoom >= 3.05;
    }
    setLabel(
      this.find('.guide'),
      !viewer ? '平面兼容模式' : viewer.zoom > 1 ? '拖动平移 · 准星复原' : '拖动旋转 · 双指缩放',
    );
    this.find('.stage').dataset.time = this.time;
  }
  refresh() {
    const next = readHome(this.cfg, this.hostState);
    const online = connected(this.hostState);
    // HA also updates for unrelated entities. Do not re-render on these changes.
    if (this.online === online && JSON.stringify(next) === this.lastLight) return;
    this.online = online;
    this.data = next;
    this.requests.sync(this.data);
    this.paint();
  }
  paint() {
    if (!this.abort) return;
    const data = this.data,
      mode = this.find('.mode');
    const online = connected(this.hostState);
    const bound = Object.keys(this.cfg.entities).length;
    const live = Object.values(data).some((s) => s.ops.length);
    const label = this.demo
      ? '离线演示'
      : !online
        ? 'HA 未连接'
        : !bound
          ? '待绑定'
          : !this.cfg.controls
            ? 'HA 只读'
            : live
              ? 'HA 控制'
              : 'HA 待核对';
    setLabel(mode, label);
    mode.dataset.tone = !this.demo && (!online || !bound || !this.cfg.controls || !live) ? 'warn' : '';
    const lamps = devices.filter((d) => d.kind === 'light');
    const lit = lamps.filter((d) => data[d.key].on);
    const total = lamps.some((d) => data[d.key].available) ? lit.length + ' 盏灯已开' : '暂无灯光回报';
    if (this.find('.total').textContent !== total)
      this.find('.total').innerHTML = icon('bulb', 17) + '<span>' + total + '</span>';
    const lightsByRoom = (key) => lit.some((d) => d.space === key);
    for (const el of this.all('[data-room]')) {
      const key = el.dataset.room;
      press(el, key === this.room);
      el.classList.toggle('on', lightsByRoom(key));
    }
    for (const el of this.all('[data-bulb]')) {
      const key = el.dataset.bulb;
      press(el, key === this.selected);
      el.classList.toggle('on', !!data[key].on);
    }
    const room = spaces.find((r) => r.key === this.room);
    const units = devices.filter((d) => d.space === this.room);
    const count = units.filter((d) => data[d.key].available).length;
    setLabel(this.find('.room-head h2'), room.name);
    setLabel(
      this.find('.summary'),
      this.demo ? units.length + ' 件设备' : count + ' / ' + units.length + ' 可用',
    );
    for (const s of scenes) {
      const el = this.find(`[data-scene="${s.key}"]`),
        state = data[s.key];
      const busy = this.requests.has(s.key);
      el.disabled = busy || !state.ops.includes('run');
      if (!this.demo)
        setLabel(el.querySelector('small'), busy ? '等待回应' : state.readOnly ? '只读' : state.status);
    }
    this.updateRows(units);
    const stamp = JSON.stringify(data);
    if (this.lastLight !== stamp) {
      this.lastLight = stamp;
      this.viewer?.update(data);
    }
  }
  updateRows(units) {
    const pack = this.find('.units');
    if (pack.dataset.room !== this.room) {
      pack.replaceChildren();
      this.editing = null;
      pack.dataset.room = this.room;
    }
    for (const d of units) {
      const prev = pack.querySelector(`[data-unit="${d.key}"]`);
      if (prev && this.editing && prev.contains(this.editing)) continue;
      const html = row(d, this.data[d.key], this.selected === d.key, this.requests.has(d.key));
      if (prev?._html === html) continue;
      const fragment = document.createElement('template');
      fragment.innerHTML = html;
      const next = fragment.content.firstElementChild;
      next._html = html;
      if (!prev) {
        pack.append(next);
        continue;
      }
      const active = this.root.activeElement;
      let focus;
      if (active && prev.contains(active)) {
        if (active.dataset.change)
          focus = next.querySelector(`[data-change="${active.dataset.change}"]`);
        else if (active.dataset.select) focus = next.querySelector('[data-select]');
        else if (active.matches('.switch')) focus = next.querySelector('.switch');
        else focus = next.querySelector(`[data-op="${active.dataset.op}"]`);
      }
      prev.replaceWith(next);
      if (focus && !focus.disabled) focus.focus({ preventScroll: true });
    }
  }
  go(key, bulb) {
    if (!spaces.some((s) => s.key === key)) return;
    if (this.room !== key || bulb) this.selected = bulb || devices.find((d) => d.space === key)?.key;
    this.room = key;
    this.paint();
    this.place();
    if (this.viewer?.zoom > 1) this.viewer.focus(key);
  }
  input(e) {
    const el = e.target;
    if (!el.dataset.change) return;
    el.classList.remove('missing');
    el.style.setProperty(
      '--amount',
      ((el.valueAsNumber - Number(el.min)) / (Number(el.max) - Number(el.min))) * 100 + '%',
    );
    setLabel(
      el.parentNode.querySelector('output'),
      el.value + (el.dataset.change === 'kelvin' ? ' K' : '%'),
    );
  }
  commit(e) {
    const el = e.target;
    if (!el.dataset.change || !el.isConnected || el.disabled) return;
    this.editing = null;
    const { key, change } = el.dataset;
    if (this.selected === key && this.data[key]?.[change] !== el.valueAsNumber)
      this.act(key, change, el.valueAsNumber);
    else this.paint();
  }
  click(e) {
    const b = e.target.closest('button');
    if (!b || !b.isConnected || b.disabled || e.defaultPrevented) return;
    const p = this.down;
    this.down = null;
    if (e.detail && p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) return;
    const { room, bulb, select, scene, op, key, do: action } = b.dataset;
    if (room) {
      this.go(room);
      return;
    }
    if (bulb) {
      this.go(known.get(bulb).space, bulb);
      return;
    }
    if (select) {
      this.selected = this.selected === select ? null : select;
      this.paint();
      this.place();
      return;
    }
    if (op) {
      this.act(key, op);
      return;
    }
    if (scene) {
      this.confirm(scene);
      return;
    }
    if (lighting.includes(action)) {
      this.time = action;
      this.viewer?.sunlight(action);
      this.viewer?.update(this.data);
      this.toast(title[action] + '预览 · 设备未改变');
    } else if (layers.includes(action)) {
      this.layer = action;
      this.place();
    } else if (views.includes(action)) this.viewer?.reset(action);
    else if (action === 'focus') this.viewer?.focus(this.room);
    else if (action === 'reset') this.viewer?.reset(this.cfg.view);
    else if (action === 'plus' || action === 'minus')
      this.viewer?.magnify(action === 'plus' ? 1.25 : 0.8);
    else if (action === 'help') this.dialog(guidance(this.demo, !this.viewer));
    else if (action === 'cancel') this.find('dialog').close();
    else if (action === 'confirm') {
      const pending = this.pendingScene;
      this.pendingScene = null;
      this.find('dialog').close();
      if (pending) this.act(pending, 'run', true);
    }
    this.syncTools();
  }
  act(key, op, value) {
    if (!this.data[key]?.ops.includes(op)) return;
    if (!this.demo) {
      this.requests.send(this.cfg, this.hostState, key, op, value);
      return;
    }
    simulate(this.data, key, op, value);
    if (op === 'run') this.toast(known.get(key).name + ' · 已演示');
    if (op === 'stop') this.toast('演示窗帘已停止');
    this.paint();
  }
  confirm(key) {
    const scene = known.get(key);
    if (scene?.kind !== 'scene') return;
    this.pendingScene = key;
    const message = this.demo
      ? scene.hint + (key === 'meal' ? '，保持开关与亮度' : '') + '。仅在本页演示。'
      : '将运行你绑定的 HA 场景，可能控制多台真实设备。请先在 HA 核对场景内容。';
    this.dialog(`<h2>${scene.name}场景</h2><p>${message}</p>
      <div class="pair"><button type="button" data-do="cancel" autofocus>取消</button>
      <button type="button" class="primary" data-do="confirm">${this.demo ? '演示效果' : '运行场景'}</button></div>`);
  }
  dialog(html) {
    this.find('.dialog-content').innerHTML = html;
    this.find('dialog h2').id = 'lumen-dialog-title';
    this.find('dialog').showModal();
  }
  toast(message) {
    const box = this.find('.toast');
    box.hidden = false;
    setLabel(box, message);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      box.hidden = true;
    }, 3600);
  }
}
if (!customElements.get('lumen-house-card')) {
  customElements.define('lumen-house-card', LumenHouse);
  (window.customCards = window.customCards || []).push({
    type: 'lumen-house-card',
    name: '微光居所 · Lumen House',
    preview: false,
    description: '六个空间的立体控制面板。首次添加为离线演示。',
  });
}

import { validate, safeCurtain, defaults } from './core/config.js';
import { known, spaces } from './core/plan.js';

// The HA dashboard editor owns persistence. Nothing here is stored by the card.
class Editor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.addEventListener('change', (e) => this.change(e.target));
  }
  setConfig(value) {
    this.cfg = { ...defaults, ...value };
    this.paint();
  }
  set hass(value) {
    const empty = !this.host?.states;
    this.host = value;
    if (empty && value?.states) this.paint();
  }
  change(el) {
    const { option, slotKey, lockKey } = el.dataset;
    const next = { ...this.cfg };
    if (option) next[option] = el.type === 'checkbox' ? el.checked : el.value;
    else if (slotKey) {
      next.entities = { ...next.entities };
      if (el.value) next.entities[slotKey] = el.value;
      else delete next.entities[slotKey];
    } else if (lockKey) {
      const locked = new Set(next.locked || []);
      if (el.checked) locked.add(lockKey);
      else locked.delete(lockKey);
      next.locked = [...locked];
    } else return;
    if (option === 'mode') next.controls = false;
    try {
      validate(next);
    } catch (err) {
      this.paint();
      this.shadowRoot.querySelector('[role=alert]').textContent = err.message;
      return;
    }
    this.cfg = next;
    this.paint();
    this.dispatchEvent(
      new CustomEvent('config-changed', { detail: { config: next }, bubbles: true, composed: true }),
    );
  }
  paint() {
    if (!this.cfg) return;
    const raw = this.cfg,
      root = this.shadowRoot;
    root.innerHTML = `<style>
      :host{display:block;color:var(--primary-text-color);font:inherit}
      label,select{display:block}
      label{font-size:14px;margin:10px 0}
      select{min-height:44px;border:1px solid var(--divider-color,#bcc3bd);border-radius:10px;
        margin-top:4px;width:100%;font:inherit;color:inherit;padding:6px;background:var(--card-background-color,#fff)}
      input{width:19px;height:19px;vertical-align:middle}
      p{line-height:1.6}
      [role=alert]{color:var(--error-color,#a22)}
      summary{font-size:16px;font-weight:600;padding:14px 0;cursor:pointer}
      details{border-bottom:1px solid var(--divider-color,#c4cac3)}
      .entry{display:grid;align-items:center;grid-template-columns:minmax(0,1fr) auto;gap:8px}
    </style>
    <label>运行方式<select data-option="mode"><option value="demo">离线演示</option><option value="home_assistant">Home Assistant</option></select></label>
    <label>界面<select data-option="layout"><option value="auto">自适应</option><option value="desktop">宽屏</option><option value="mobile">手机优先</option></select></label>
    <label>默认视角<select data-option="view"><option value="isometric">立体</option><option value="plan">平面</option></select></label>
    <label>默认光线<select data-option="daylight"><option value="day">日间</option><option value="evening">黄昏</option><option value="night">夜间</option></select></label>
    <label>默认房间<select data-option="room">${spaces.map((r) => `<option value="${r.key}">${r.name}</option>`).join('')}</select></label>
    <div role="alert"></div>
    <div class="private"></div>`;
    for (const el of root.querySelectorAll('select'))
      if (raw[el.dataset.option]) el.value = raw[el.dataset.option];
    const group = root.querySelector('.private');
    if (raw.mode !== 'home_assistant') {
      group.textContent = '演示只使用虚构数据。选择 Home Assistant 后可绑定自己的实体。';
      return;
    }
    group.innerHTML = `<p>请选择与位置对应的实体。建议先保持只读，逐一核实后启用。锁定只限制本卡的直接操作，已绑定的场景仍可影响这些设备。</p>
      <label><input type="checkbox" data-option="controls"> 允许本卡发出真实控制指令</label>`;
    group.querySelector('input').checked = raw.controls === true;
    const states = this.host?.states || {};
    const claimed = new Set(Object.values(raw.entities || {}));
    const ids = Object.keys(states).sort();
    for (const zone of [...spaces, { key: undefined, name: '场景' }]) {
      const details = document.createElement('details');
      details.open = this.section === zone.name;
      const summary = document.createElement('summary');
      summary.textContent = zone.name;
      details.append(summary);
      for (const [key, d] of known) {
        if (d.space !== zone.key) continue;
        const old = raw.entities?.[key] || '';
        const item = document.createElement('div');
        item.className = 'entry';
        item.innerHTML = `<label>${d.name}<select data-slot-key="${key}"></select></label>
          <label><input type="checkbox" data-lock-key="${key}" aria-label="锁定${d.name}">锁定</label>`;
        const select = item.querySelector('select');
        select.add(new Option('未绑定', ''));
        const choices = ids.filter(
          (id) =>
            id.startsWith(d.kind + '.') &&
            (!claimed.has(id) || id === old) &&
            (d.kind !== 'cover' || safeCurtain(states[id]?.attributes)),
        );
        if (old && !choices.includes(old)) select.add(new Option('待核对 · ' + old, old));
        for (const id of choices) {
          const name = states[id]?.attributes?.friendly_name;
          select.add(new Option(typeof name === 'string' ? name + ' · ' + id : id, id));
        }
        select.value = old;
        item.querySelector('input').checked = Array.isArray(raw.locked) && raw.locked.includes(key);
        item.addEventListener('change', () => {
          this.section = zone.name;
        });
        details.append(item);
      }
      group.append(details);
    }
  }
}
if (!customElements.get('lumen-house-editor')) customElements.define('lumen-house-editor', Editor);

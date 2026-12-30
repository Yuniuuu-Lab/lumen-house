"""Optional browser QA. Starts only isolated, offline contexts with synthetic data."""

import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = Path(__file__).resolve().parents[1]
DEMO = (BASE / "dist" / "demo.html").as_uri()
CARD = BASE / "dist" / "lumen-house.js"
SIZES = [(1440, 960), (1140, 760), (852, 393), (430, 932), (390, 844), (320, 640)]

METRICS = """() => {
  const host=document.querySelector('lumen-house-card'), root=host.root;
  const rect=e=>e.getBoundingClientRect();
  const visible=e=>e.offsetWidth&&!e.hidden;
  const controls=[...root.querySelectorAll('button,input[type=range]')].filter(visible);
  const targets=controls.filter(el=>rect(el).width<43.9||rect(el).height<43.9)
    .map(el=>[el.className,el.getAttribute('aria-label'),rect(el).width,rect(el).height]);
  const pins=[...root.querySelectorAll('.pin')].filter(visible);
  const overlaps=[];
  for(const el of pins){
    const a=rect(el);
    for(const other of controls){
      if(el===other)continue;
      const b=rect(other);
      if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&
        Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5)overlaps.push(el.getAttribute('aria-label'));
    }
  }
  return {overflow:document.documentElement.scrollWidth-innerWidth,targets,overlaps,
    pins:pins.map(el=>el.dataset.room||el.dataset.bulb),triangles:host.viewer?.renderer.info.render.triangles||0};
}"""

HARNESS = """() => {
  const h=document.createElement('lumen-house-card');
  window.actions=[];
  const ids={ceiling:'light.lumen_example_main',reading:'light.lumen_example_read',
    linen:'cover.lumen_example_blind',screen:'media_player.lumen_example_media',meal:'scene.lumen_example_meal'};
  const states={
    [ids.ceiling]:{state:'on',attributes:{friendly_name:'<img src=x onerror=alert(0)>',brightness:128,
        supported_color_modes:['color_temp'],min_color_temp_kelvin:2700,max_color_temp_kelvin:5000,color_temp_kelvin:3300}},
    [ids.reading]:{state:'off',attributes:{supported_color_modes:['onoff']}},
    [ids.linen]:{state:'open',attributes:{device_class:'curtain',current_position:55,supported_features:15}},
    [ids.screen]:{state:'playing',attributes:{supported_features:9,is_volume_muted:false}},
    [ids.meal]:{state:'unknown',attributes:{}}
  };
  const hass={states,connected:true,callService(...args){window.actions.push(args);return Promise.resolve();}};
  window.fixture={h,ids,states,hass,cfg:{mode:'home_assistant',entities:ids,locked:['reading']}};
  h.hass=hass;h.setConfig(window.fixture.cfg);document.body.append(h);
}"""


def assess(page, expected, use_3d=True):
    status = page.evaluate(METRICS)
    assert status["overflow"] <= 0, status
    assert not status["targets"], status
    assert not status["overlaps"], status
    assert len(status["pins"]) == expected, status
    assert (status["triangles"] > 50000) == use_3d, status
    return status


def press(page, selector, touch):
    loc = page.locator(selector)
    if touch:
        loc.tap()
    else:
        loc.click()


def demo(page, touch, thorough, webgl=True):
    if not webgl:
        page.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
    page.goto(DEMO)
    page.wait_for_selector("button[data-do=help]")
    page.wait_for_timeout(400)
    click = lambda s: press(page, s, touch)
    stats = assess(page, 6, webgl)
    if webgl and 666 <= page.viewport_size["width"] < 1040 and page.viewport_size["height"] <= 540:
        switch = page.locator(".switch[data-key=ceiling]").bounding_box()
        assert switch["y"] + switch["height"] < page.viewport_size["height"]
    if not webgl:
        assert page.locator(".flat").is_visible()
        click(".rooms [data-room=studio]")
        click("[data-key=desk].switch")
        assert page.evaluate("panel.data.desk.on")
        return
    for key in stats["pins"]:
        click(f".pin[data-room={key}]")
        assert page.evaluate("panel.room") == key
    click("[data-do=bulbs]")
    stats = assess(page, 9)
    for key in stats["pins"]:
        click(f".pin[data-bulb={key}]")
        assert page.evaluate("panel.selected") == key
        assert page.locator(f"[data-unit={key}]").is_visible()
    assert page.evaluate("panel.data.ceiling.on")
    click("[data-do=areas]")
    click(".rooms [data-room=lounge]")
    click(".switch[data-key=ceiling]")
    assert not page.evaluate("panel.data.ceiling.on")
    click(".switch[data-key=ceiling]")
    assert page.evaluate("panel.data.ceiling.on")
    click("[data-select=linen]")
    click("[data-op=close]")
    assert page.evaluate("panel.data.linen.position") == 0
    click("[data-op=open]")
    assert page.evaluate("panel.data.linen.position") == 100
    click("[data-scene=soft]")
    click("[data-do=cancel]")
    assert page.evaluate("panel.data.ceiling.level") == 72
    click("[data-scene=soft]")
    click("[data-do=confirm]")
    assert page.evaluate("panel.data.ceiling.level") == 70
    click("[data-do=night]")
    click("[data-do=plan]")
    assert page.evaluate("panel.viewer.view") == "plan"
    assert page.evaluate("panel.viewer.mode") == "night"
    assess(page, 6)
    if not thorough:
        return
    click("[data-do=clean]")
    click("[data-do=reset]")
    box = page.locator("canvas").bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    old = page.evaluate("panel.room")
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 58, y + 20, steps=6)
    page.mouse.up()
    assert page.evaluate("panel.room") == old
    assert page.evaluate("panel.viewer.view") == "free"
    click("[data-do=plus]")
    assert page.evaluate("panel.viewer.zoom") > 1
    click("[data-do=reset]")
    assert page.evaluate("panel.viewer.zoom") == 1
    click("[data-do=help]")
    assert page.locator("dialog").is_visible()
    click("[data-do=cancel]")
    click("[data-select=ceiling]")
    slider = page.locator("input[data-change=level]")
    slider.press("ArrowRight")
    assert page.evaluate("panel.data.ceiling.level") == 71
    page.reload()
    assert page.evaluate("panel.data.ceiling.level") == 72


def mock_home(page):
    page.set_content("<style>body{margin:0}</style>")
    page.add_script_tag(path=str(CARD), type="module")
    page.wait_for_function("!!customElements.get('lumen-house-card')")
    page.evaluate(HARNESS)
    assert page.locator(".switch[data-key=ceiling]").is_disabled()
    assert not page.evaluate("actions.length")
    page.evaluate("fixture.h.setConfig({...fixture.cfg,controls:true})")
    assert page.locator(".switch[data-key=reading]").is_disabled()
    page.locator(".switch[data-key=ceiling]").click()
    assert page.evaluate("actions") == [["light", "turn_off", {}, {"entity_id": "light.lumen_example_main"}, False]]
    assert page.evaluate("fixture.h.data.ceiling.on")
    assert page.locator(".switch[data-key=ceiling]").is_disabled()
    page.evaluate("""() => {const {states,ids,hass,h}=fixture;states[ids.ceiling].state='off';h.hass=hass;}""")
    assert not page.evaluate("fixture.h.data.ceiling.on")
    assert page.locator(".switch[data-key=ceiling]").is_enabled()
    page.locator("[data-select=linen]").click()
    page.locator("[data-op=close]").click()
    assert page.evaluate("actions.at(-1)[1]") == "close_cover"
    assert page.evaluate("fixture.h.data.linen.position") == 55
    assert page.locator("[data-op=stop]").is_enabled()
    page.locator("[data-op=stop]").click()
    assert page.evaluate("actions.at(-1)[1]") == "stop_cover"
    page.locator("[data-scene=meal]").click()
    assert page.evaluate("actions.length") == 3
    page.locator("[data-do=confirm]").click()
    assert page.evaluate("actions.at(-1)") == ["scene", "turn_on", {}, {"entity_id": "scene.lumen_example_meal"}, False]
    page.evaluate("fixture.h.hass={...fixture.hass,connected:false}")
    assert page.locator(".mode").inner_text() == "HA 未连接"
    assert not page.locator(".switch").count()
    assert not page.locator("[data-op]").count()
    page.evaluate("""() => {
      const {h,hass,cfg}=fixture;
      const editor=h.constructor.getConfigElement();
      editor.hass=hass;editor.setConfig(cfg);document.body.append(editor);
      editor.addEventListener('config-changed',e=>window.edited=e.detail.config);
    }""")
    assert page.locator("lumen-house-editor img").count() == 0
    page.locator("input[data-option=controls]").check()
    assert page.evaluate("edited.controls")
    first = page.locator("lumen-house-editor details").first
    first.locator("summary").click()
    first.locator("[data-lock-key=ceiling]").check()
    assert page.evaluate("edited.locked.includes('ceiling')")
    assert page.evaluate("actions.length") == 4
    page.evaluate("fixture.h.remove()")
    page.wait_for_timeout(100)
    assert page.evaluate("fixture.h.viewer===null && fixture.h.hostState===null")


def matrix(page):
    # The width of the HA card can differ from the window width.
    sizes = [
        (320, 568), (360, 680), (375, 667), (390, 844), (393, 852),
        (402, 874), (412, 823), (430, 932), (440, 956), (526, 727),
        (650, 850), (668, 953), (728, 975), (810, 1080), (920, 1240),
        (960, 800), (1100, 780), (1366, 768), (1400, 910), (1560, 990),
        (568, 320), (640, 360), (666, 350), (667, 375), (720, 380),
        (740, 360), (786, 360), (812, 375), (844, 390), (852, 393),
        (880, 408), (900, 380), (932, 430), (944, 485), (1024, 530),
    ]
    page.goto(DEMO)
    for layout in ("auto", "mobile"):
        page.evaluate("layout=>panel.setConfig({layout})", layout)
        page.wait_for_selector(".stage")
        for w, h in sizes:
            page.set_viewport_size({"width": w, "height": h})
            page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))")
            for layer, expected in (("areas", 6), ("bulbs", 9)):
                page.evaluate("k=>panel.root.querySelector('[data-do='+k+']').click()", layer)
                try:
                    assess(page, expected)
                except AssertionError as e:
                    raise AssertionError((layout, w, h, layer, str(e))) from e
    print("Checked 35 sizes, two layouts and two marker layers.", flush=True)


def run(browser, name, size, test):
    width, height = size
    mobile = width < 960
    context = browser.new_context(offline=True, service_workers="block",
        viewport={"width": width, "height": height}, is_mobile=mobile, has_touch=mobile, device_scale_factor=1)
    try:
        page = context.new_page()
        page.set_default_timeout(5000)
        errors, requests = [], []
        page.on("pageerror", lambda e: errors.append(str(e)[:150]))
        page.on("request", lambda r: requests.append(r.resource_type) if not r.url.startswith("file:") else None)
        page.on("console", lambda m: errors.append(m.text[:150]) if m.type == "error" else None)
        print(f"{name} {test} {width}×{height}", flush=True)
        if test == "matrix":
            matrix(page)
        elif test == "mock":
            mock_home(page)
        else:
            demo(page, mobile, width in (1440, 390), webgl=test != "fallback")
        assert not errors, errors
        assert not requests, requests
    finally:
        context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--engine", choices=("webkit", "chromium", "both"), default="both")
    parser.add_argument("--chrome", action="store_true", help="Use installed Chrome in an isolated temporary profile")
    parser.add_argument("--case", choices=("demo", "fallback", "mock", "all"), default="all")
    parser.add_argument("--matrix", action="store_true", help="Check additional sizes and marker collision rules")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        for engine in ("webkit", "chromium") if args.engine == "both" else (args.engine,):
            options = {}
            if engine == "chromium" and args.chrome:
                options = {"channel": "chrome", "args": ["--disable-background-networking", "--disable-sync"]}
            browser = getattr(playwright, engine).launch(headless=True, **options)
            try:
                if args.matrix:
                    run(browser, engine, (390, 844), "matrix")
                if args.case in ("demo", "all"):
                    for size in SIZES:
                        run(browser, engine, size, "demo")
                if args.case in ("mock", "all"):
                    run(browser, engine, SIZES[0], "mock")
                if args.case in ("fallback", "all"):
                    run(browser, engine, SIZES[-2], "fallback")
            finally:
                browser.close()
    print("Browser checks passed. No page network requests or script errors.")


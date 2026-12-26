import os, sys, time, threading, http.server, socketserver
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = "/workspace/luzhou-3d-map"
OUT = "/workspace/luzhou-map/screenshots"
os.makedirs(OUT, exist_ok=True)
os.makedirs(os.path.join(ROOT, "dist"), exist_ok=True)

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)
    def log_message(self, format, *args):
        pass

httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
port = httpd.server_address[1]
t = threading.Thread(target=httpd.serve_forever, daemon=True)
t.start()
url = f"http://127.0.0.1:{port}/index.html"

errors = []
warnings = []

def wait_frames(page, n=25):
    page.evaluate(f"""() => new Promise(res => {{
        let k = 0;
        function step() {{ if (++k >= {n}) res(); else requestAnimationFrame(step); }}
        requestAnimationFrame(step);
    }})""")

def set_cam(page, x, y, z, yaw, pitch):
    page.evaluate("""([x, y, z, yaw, pitch]) => {
        if (!DRONE.on) droneStart(POV.a, null, false);
        droneAuto(false);
        DRONE.rise = 0; DRONE.v = [0, 0, 0];
        DRONE.p = [x, y, z];
        POV.yaw = yaw; POV.pitch = pitch; POV.lookY = 0; POV.lookP = 0;
        if (typeof droneTags === 'function') droneTags();
    }""", [x, y, z, yaw, pitch])
    wait_frames(page, 28)

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="/usr/bin/google-chrome",
        headless=True,
        args=[
            "--use-gl=angle", "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
            "--no-sandbox", "--disable-dev-shm-usage"
        ]
    )
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.on("pageerror", lambda e: (errors.append(f"PAGEERROR: {e}"), print("LIVE_PAGEERR:", e, flush=True)))
    page.on("console", lambda m: errors.append(f"CONSOLE_ERR: {m.text}") if m.type == "error" else (warnings.append(m.text) if m.type == "warning" else None))

    page.goto(url, wait_until="domcontentloaded", timeout=60000)
    page.wait_for_function("() => typeof POV !== 'undefined' && POV.active && typeof LZ !== 'undefined' && LZ.spots && LZ.spots.length === 16", timeout=45000)
    wait_frames(page, 40)

    # Report active original module stats
    stats = page.evaluate("""() => ({
        spots: LZ.spots.length,
        buildings: LZ.layout.buildings.length,
        forestTrees: (typeof FOREST !== 'undefined' && FOREST.L) ? FOREST.L.length : 0,
        hasLife: !!(typeof LIFE !== 'undefined' && LIFE.g),
        hasAtmos: !!(typeof AT !== 'undefined' && AT.g),
        hasLamp: !!(typeof LMP !== 'undefined' && LMP.g),
        hasNeon: !!(typeof NEO !== 'undefined' && NEO.g),
        hasGlow: !!(typeof GLOW !== 'undefined' && GLOW.tex && GLOW.tex.value),
        hasShade: !!(typeof SHADE !== 'undefined' && SHADE.on),
        hasHorizon: !!(POV && POV.horizon),
        kois: (LZ.kois || []).length,
        pets: (LZ.pets || []).length,
        drawCalls: POV.renderer ? POV.renderer.info.render.calls : -1
    })""")
    print("RUNTIME_STATS:", stats)

    # 1. day_overview.png
    page.evaluate("() => { lzSetTimeMode('day'); lzSetOverview(); }")
    wait_frames(page, 30)
    page.screenshot(path=f"{OUT}/day_overview.png")

    # Also save og-cover.png (1200x630)
    img = Image.open(f"{OUT}/day_overview.png").convert("RGB")
    og = img.resize((1200, 750), Image.LANCZOS).crop((0, 60, 1200, 690))
    og.save(f"{OUT}/og-cover.png")
    og.save(f"{ROOT}/og-cover.png")
    og.save(f"{ROOT}/dist/og-cover.png")

    # 2. miaokou_closeup.png (Yonglian Temple + Zhouwuzhu + Miaokou Night Market)
    yl = page.evaluate("() => { const s = LZ.spots.find(x => x.id === 'yonglian-temple'); return [s.x, s.z]; }")
    set_cam(page, yl[0] - 4, 24, yl[1] + 28, -0.10, -0.58)
    page.screenshot(path=f"{OUT}/miaokou_closeup.png")

    # 3. fuan_temple.png (Zhengda Main Store + Fuan Temple)
    fa = page.evaluate("() => { const a = LZ.spots.find(x => x.id === 'zhengda-main'), b = LZ.spots.find(x => x.id === 'fuan-temple'); return [(a.x + b.x) / 2, (a.z + b.z) / 2]; }")
    set_cam(page, fa[0], 22, fa[1] + 26, 0.0, -0.60)
    page.screenshot(path=f"{OUT}/fuan_temple.png")

    # 4. lizhai_closeup.png (Lee House + courtyard flowers + half-moon pond koi + butterflies)
    lh = page.evaluate("() => { const s = LZ.spots.find(x => x.id === 'lee-house'); return [s.x, s.z]; }")
    set_cam(page, lh[0] + 6, 16, lh[1] + 21, 0.24, -0.52)
    page.screenshot(path=f"{OUT}/lizhai_closeup.png")

    # 5. sunset_canal.png (Breeze Canal sunset waves + ducks + sailboats + park trees)
    bc = page.evaluate("() => { const s = LZ.spots.find(x => x.id === 'breeze-canal'); return [s.x, s.z]; }")
    page.evaluate("() => lzSetTimeMode('sunset')")
    set_cam(page, bc[0] - 4, 20, bc[1] + 34, 0.28, -0.34)
    page.screenshot(path=f"{OUT}/sunset_canal.png")

    # 6. night_market.png (Miaokou Night Market night mode + lamp3d + neon3d + glow3d)
    page.evaluate("() => lzSetTimeMode('night')")
    set_cam(page, yl[0] - 2, 20, yl[1] + 26, -0.06, -0.52)
    page.screenshot(path=f"{OUT}/night_market.png")

    # 7. first_person.png (First-person in front of Yonglian Temple, day mode)
    page.evaluate("() => { lzSetTimeMode('day'); lzWalkAtSpot('yonglian-temple'); POV.yaw = 0; POV.pitch = 0.10; }")
    wait_frames(page, 30)
    page.screenshot(path=f"{OUT}/first_person.png")

    # 8. mobile_393.png (393x851 mobile viewport)
    mpage = browser.new_page(viewport={"width": 393, "height": 851}, is_mobile=True, has_touch=True)
    mpage.on("pageerror", lambda e: errors.append(f"MOBILE_PAGEERROR: {e}"))
    mpage.on("console", lambda m: errors.append(f"MOBILE_CONSOLE_ERR: {m.text}") if m.type == "error" else None)
    mpage.goto(url, wait_until="domcontentloaded", timeout=60000)
    mpage.wait_for_function("() => typeof POV !== 'undefined' && POV.active && typeof LZ !== 'undefined' && LZ.spots && LZ.spots.length === 16", timeout=45000)
    wait_frames(mpage, 35)
    mpage.screenshot(path=f"{OUT}/mobile_393.png")

    browser.close()

httpd.shutdown()

# Build 4x2 preview_grid.png
names = [
    "day_overview.png", "miaokou_closeup.png", "fuan_temple.png", "lizhai_closeup.png",
    "sunset_canal.png", "night_market.png", "first_person.png", "mobile_393.png"
]
tw, th = 640, 400
grid = Image.new("RGB", (tw * 4, th * 2), (24, 28, 34))
for i, nm in enumerate(names):
    im = Image.open(f"{OUT}/{nm}").convert("RGB")
    im.thumbnail((tw, th), Image.LANCZOS)
    x = (i % 4) * tw + (tw - im.width) // 2
    y = (i // 4) * th + (th - im.height) // 2
    grid.paste(im, (x, y))
grid.save(f"{OUT}/preview_grid.png")

print("CONSOLE_ERRORS:", len(errors))
for e in errors:
    print("  ERR:", e)
if warnings:
    print("WARNINGS:", len(warnings))
    for w in warnings[:10]:
        print("  WARN:", w)

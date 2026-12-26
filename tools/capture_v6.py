#!/usr/bin/env python3
import os, json, threading, http.server, socketserver
from playwright.sync_api import sync_playwright
from PIL import Image

DIST = "/workspace/luzhou-3d-map/dist"
OUT = "/workspace/luzhou-map/screenshots"
os.makedirs(OUT, exist_ok=True)

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw): super().__init__(*a, directory=DIST, **kw)
    def log_message(self, *a): pass

httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{port}/"

READY_JS = """() => {
  if (typeof POV === 'undefined' || !POV.active || typeof LZ === 'undefined' || !LZ.spots || LZ.spots.length !== 16) return false;
  const ld = document.getElementById('loading');
  if (ld && !ld.classList.contains('done')) return false;
  const pw = document.getElementById('pov-warm');
  if (pw && !pw.classList.contains('hidden') && getComputedStyle(pw).display !== 'none' && parseFloat(getComputedStyle(pw).opacity) > 0.05) return false;
  return true;
}"""

def wait_frames(page, n=5):
    page.evaluate(f"() => new Promise(r => {{ let i=0; const f=()=>{{ if(++i>={n}) r(); else requestAnimationFrame(f); }}; requestAnimationFrame(f); }})")

def set_cam(page, x, y, z, yaw, pitch, mode="day"):
    page.evaluate("""([x,y,z,yaw,pitch,mode]) => {
        if (typeof lzSetTimeMode === 'function') lzSetTimeMode(mode);
        if (typeof lzCloseSpot === 'function') lzCloseSpot();
        if (!DRONE.on) droneStart(POV.a, null, false);
        droneAuto(false);
        DRONE.rise = 0; DRONE.v = [0,0,0];
        DRONE.p = [x, y, z];
        POV.yaw = yaw; POV.pitch = pitch;
        POV.lookY = 0; POV.lookP = 0;
    }""", [x, y, z, yaw, pitch, mode])
    wait_frames(page, 5)

def look_at_spot(page, spot_id, dist=20, elev=12, side_offset=0, mode="day"):
    page.evaluate("""([sid, dist, elev, side, mode]) => {
        if (typeof lzSetTimeMode === 'function') lzSetTimeMode(mode);
        if (typeof lzCloseSpot === 'function') lzCloseSpot();
        const sp = LZ.spotMap.get(sid) || (LZ.layout.mrtStations || []).find(m => m.id === sid);
        if (!sp) throw new Error('Spot not found: ' + sid);
        if (!DRONE.on) droneStart(POV.a, null, false);
        droneAuto(false);
        DRONE.rise = 0; DRONE.v = [0,0,0];
        const rot = sp.rot || 0;
        const fx = Math.sin(rot), fz = Math.cos(rot);
        const rx = Math.cos(rot), rz = -Math.sin(rot);
        const cx = sp.x + fx * dist + rx * side;
        const cz = sp.z + fz * dist + rz * side;
        DRONE.p = [cx, elev, cz];
        const dx = sp.x - cx, dz = sp.z - cz;
        POV.yaw = Math.atan2(-dx, -dz);
        POV.pitch = Math.atan2(2.2 - elev, Math.hypot(dx, dz));
        POV.lookY = 0; POV.lookP = 0;
    }""", [spot_id, dist, elev, side_offset, mode])
    wait_frames(page, 5)

errors, warnings = [], []

with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=True, executable_path="/usr/bin/google-chrome",
        args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--no-sandbox","--disable-dev-shm-usage"]
    )
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))
    page.on("console", lambda m: errors.append(f"CONSOLE_ERR: {m.text}") if m.type == "error" else (warnings.append(m.text) if m.type == "warning" else None))

    page.goto(url, wait_until="domcontentloaded", timeout=60000)
    page.wait_for_function(READY_JS, timeout=60000)
    wait_frames(page, 5)

    # 1. v6_day_overview.png
    page.evaluate("() => { lzSetTimeMode('day'); lzSetOverview(); }")
    wait_frames(page, 6)
    page.screenshot(path=f"{OUT}/v6_day_overview.png")

    overview_stats = page.evaluate("""() => ({
        calls: POV.renderer.info.render.calls,
        triangles: POV.renderer.info.render.triangles,
        trees: (typeof FOREST !== 'undefined' && FOREST.L) ? FOREST.L.length : 0,
        buildings: LZ.layout.buildings.length,
        spots: LZ.spots.length,
        mrt: LZ.layout.mrtStations.length,
        gfx: GFX.cur ? GFX.cur.name : 'unknown',
        pixelRatio: POV.renderer.getPixelRatio(),
    })""")
    print("OVERVIEW_STATS:", json.dumps(overview_stats, ensure_ascii=False))

    img = Image.open(f"{OUT}/v6_day_overview.png").convert("RGB")
    img.resize((1200, 630), Image.Resampling.LANCZOS).save("/workspace/luzhou-3d-map/og-cover.png")

    # 2. v6_minquan_zhengda.png
    look_at_spot(page, "zhengda-main", dist=11, elev=7.5, side_offset=-3.5, mode="day")
    page.screenshot(path=f"{OUT}/v6_minquan_zhengda.png")
    closeup_stats = page.evaluate("() => ({ calls: POV.renderer.info.render.calls, triangles: POV.renderer.info.render.triangles })")
    print("CLOSEUP_STATS:", json.dumps(closeup_stats))

    # 3. v6_miaokou_closeup.png
    look_at_spot(page, "yonglian-temple", dist=24, elev=16, side_offset=-5, mode="day")
    page.screenshot(path=f"{OUT}/v6_miaokou_closeup.png")

    # 4. v6_changle_canal.png
    set_cam(page, -42, 26, 208, 0.72, -0.45, mode="sunset")
    page.screenshot(path=f"{OUT}/v6_changle_canal.png")

    # 5. v6_mrt_entrance.png
    look_at_spot(page, "mrt-sanmin", dist=20, elev=12, side_offset=6, mode="day")
    page.screenshot(path=f"{OUT}/v6_mrt_entrance.png")

    # 6. v6_night_market.png
    look_at_spot(page, "night-market", dist=12, elev=11, side_offset=9, mode="night")
    page.screenshot(path=f"{OUT}/v6_night_market.png")

    # 7. v6_first_person.png
    page.evaluate("() => { lzSetTimeMode('day'); lzWalkAtSpot('zhengda-main'); }")
    wait_frames(page, 5)
    page.screenshot(path=f"{OUT}/v6_first_person.png")

    # 8. v6_mobile_393.png
    mpage = browser.new_page(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True)
    mpage.goto(url, wait_until="domcontentloaded", timeout=60000)
    mpage.wait_for_function(READY_JS, timeout=60000)
    wait_frames(mpage, 5)
    mpage.evaluate("() => { lzSetTimeMode('day'); lzSetOverview(); }")
    wait_frames(mpage, 5)
    mpage.screenshot(path=f"{OUT}/v6_mobile_393.png")
    mpage.close()

    browser.close()

httpd.shutdown()
print("ERRORS:", len(errors), errors[:5])
print("WARNINGS:", len(warnings), warnings[:5])

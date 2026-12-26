#!/usr/bin/env python3
import sys, os, time, json, threading, http.server, socketserver
from playwright.sync_api import sync_playwright

SERVE_DIR = sys.argv[1] if len(sys.argv) > 1 else "/workspace/luzhou-3d-map-grok/dist"
OUT_DIR = sys.argv[2] if len(sys.argv) > 2 else "/tmp/lz-baseline"
LIVE_URL = sys.argv[3] if len(sys.argv) > 3 else None
os.makedirs(OUT_DIR, exist_ok=True)

httpd = None
if not LIVE_URL:
    class QuietHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=SERVE_DIR, **kw)
        def log_message(self, *a): pass
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    BASE_URL = f"http://127.0.0.1:{port}/"
else:
    BASE_URL = LIVE_URL

READY_JS = """() => {
  if (typeof POV === 'undefined' || !POV.active || !POV.renderer) return false;
  if (typeof LZ !== 'undefined' && (!LZ.spots || LZ.spots.length !== 16)) return false;
  const ld = document.getElementById('loading');
  if (ld && !ld.classList.contains('done')) return false;
  const pw = document.getElementById('pov-warm');
  if (pw && !pw.classList.contains('hidden') && getComputedStyle(pw).display !== 'none' && parseFloat(getComputedStyle(pw).opacity) > 0.05) return false;
  return true;
}"""

WAIT_FRAMES_JS = """(n) => new Promise(r => {
  let i = 0;
  const f = () => { if (++i >= n) r(); else requestAnimationFrame(f); };
  requestAnimationFrame(f);
})"""

METRICS_JS = """() => {
  const info = POV.renderer.info.render;
  const cam = POV.cam.position;
  return {
    calls: info.calls,
    triangles: info.triangles,
    geometries: POV.renderer.info.memory.geometries,
    textures: POV.renderer.info.memory.textures,
    cam: [Number(cam.x.toFixed(2)), Number(cam.y.toFixed(2)), Number(cam.z.toFixed(2))],
    yaw: Number(POV.yaw.toFixed(3)),
    pitch: Number(POV.pitch.toFixed(3)),
    altText: (document.getElementById('drone-alt') || {}).textContent || '',
    dpr: POV.renderer.getPixelRatio(),
    lzMs: typeof LZ !== 'undefined' ? LZ.ms : null,
  };
}"""

DIAG_JS = """() => {
  // Count visible meshes & triangles grouped by top-level or parent name/type
  const groups = {};
  let totalVisible = 0, totalInst = 0;
  POV.scene.traverse(o => {
    if (!o.visible) return;
    // check ancestor visibility
    let p = o.parent;
    while (p) { if (!p.visible) return; p = p.parent; }
    if (o.isMesh || o.isInstancedMesh || o.isLine || o.isPoints) {
      totalVisible++;
      let tris = 0;
      const g = o.geometry;
      if (g) {
        const idx = g.index;
        const pos = g.attributes && g.attributes.position;
        const baseTris = idx ? idx.count / 3 : (pos ? pos.count / 3 : 0);
        tris = o.isInstancedMesh ? baseTris * o.count : baseTris;
        if (o.isInstancedMesh) totalInst++;
      }
      const tag = (o.userData && o.userData.tag) || (o.name) || (o.parent && o.parent.name) || (o.isInstancedMesh ? 'InstancedMesh' : o.type);
      if (!groups[tag]) groups[tag] = { count: 0, tris: 0 };
      groups[tag].count++;
      groups[tag].tris += Math.round(tris);
    }
  });
  const top = Object.entries(groups).sort((a, b) => b[1].count - a[1].count).slice(0, 20);
  const topTris = Object.entries(groups).sort((a, b) => b[1].tris - a[1].tris).slice(0, 15);
  return { totalVisible, totalInst, cullCount: (typeof LZ !== 'undefined' && LZ.cull) ? LZ.cull.length : 0, topByCalls: top, topByTris: topTris };
}"""

results = {}

with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=True,
        executable_path="/usr/bin/google-chrome",
        args=[
            "--use-gl=angle",
            "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader",
            "--ignore-gpu-blocklist",
            "--no-sandbox",
            "--disable-dev-shm-usage",
        ],
    )

    # 1. Desktop initial (1280x800) + 2. Desktop 260m panorama
    ctx = browser.new_context(viewport={"width": 1280, "height": 800})
    page = ctx.new_page()
    d_errors = []
    d_404 = []
    page.on("pageerror", lambda e: d_errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: d_errors.append("console: " + m.text) if m.type == "error" else None)
    page.on("response", lambda r: d_404.append((r.status, r.url)) if r.status >= 400 else None)

    t0 = time.time()
    page.goto(BASE_URL, wait_until="domcontentloaded", timeout=90000)
    page.wait_for_function(READY_JS, timeout=120000)
    d_load = round(time.time() - t0, 2)
    page.evaluate(WAIT_FRAMES_JS, 12)
    d_init = page.evaluate(METRICS_JS)
    d_init["loadSec"] = d_load
    d_init["errors"] = list(d_errors)
    d_init["http4xx"] = list(d_404)
    page.screenshot(path=os.path.join(OUT_DIR, "desktop-initial.png"))
    results["desktop_initial"] = d_init

    # Click panorama (#lz-overview)
    page.click("#lz-overview")
    page.evaluate(WAIT_FRAMES_JS, 15)
    d_pano = page.evaluate(METRICS_JS)
    d_pano["errors"] = list(d_errors)
    d_pano["http4xx"] = list(d_404)
    d_pano["diag"] = page.evaluate(DIAG_JS)
    page.screenshot(path=os.path.join(OUT_DIR, "desktop-panorama-260m.png"))
    results["desktop_panorama"] = d_pano
    ctx.close()

    # 3. Mobile (393x852, has_touch=True, is_mobile=True, device_scale_factor=3)
    m_ctx = browser.new_context(
        viewport={"width": 393, "height": 852},
        device_scale_factor=3,
        is_mobile=True,
        has_touch=True,
        user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    )
    m_page = m_ctx.new_page()
    m_errors = []
    m_404 = []
    m_page.on("pageerror", lambda e: m_errors.append("pageerror: " + str(e)))
    m_page.on("console", lambda m: m_errors.append("console: " + m.text) if m.type == "error" else None)
    m_page.on("response", lambda r: m_404.append((r.status, r.url)) if r.status >= 400 else None)

    t0 = time.time()
    m_page.goto(BASE_URL, wait_until="domcontentloaded", timeout=90000)
    m_page.wait_for_function(READY_JS, timeout=120000)
    m_load = round(time.time() - t0, 2)
    m_page.evaluate(WAIT_FRAMES_JS, 12)
    m_init = m_page.evaluate(METRICS_JS)
    m_init["loadSec"] = m_load
    m_init["errors"] = list(m_errors)
    m_init["http4xx"] = list(m_404)
    m_page.screenshot(path=os.path.join(OUT_DIR, "mobile-393x852.png"))
    results["mobile_initial"] = m_init
    m_ctx.close()

    browser.close()

if httpd:
    httpd.shutdown()

print(json.dumps(results, ensure_ascii=False, indent=2))

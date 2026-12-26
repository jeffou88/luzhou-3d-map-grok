#!/usr/bin/env python3
import threading, http.server, socketserver, json
from playwright.sync_api import sync_playwright

class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw): super().__init__(*a, directory="/workspace/luzhou-3d-map/dist", **kw)
    def log_message(self, *a): pass

httpd = socketserver.TCPServer(("127.0.0.1", 0), Q)
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()

READY_JS = """() => {
  if (typeof POV === 'undefined' || !POV.active || typeof LZ !== 'undefined' && (!LZ.spots || LZ.spots.length !== 16)) return false;
  const ld = document.getElementById('loading');
  if (ld && !ld.classList.contains('done')) return false;
  const pw = document.getElementById('pov-warm');
  if (pw && !pw.classList.contains('hidden') && getComputedStyle(pw).display !== 'none' && parseFloat(getComputedStyle(pw).opacity) > 0.05) return false;
  return true;
}"""

errors = []
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--no-sandbox","--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    pg.goto(f"http://127.0.0.1:{port}/", wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_function(READY_JS, timeout=90000)
    pg.evaluate("() => new Promise(r => { let i=0; const f=()=>{ if(++i>=8) r(); else requestAnimationFrame(f); }; requestAnimationFrame(f); })")
    info = pg.evaluate("""() => ({
      p: DRONE.p.slice(), yaw: POV.yaw, pitch: POV.pitch,
      alt: document.getElementById('drone-alt') && document.getElementById('drone-alt').textContent,
      cam: [POV.cam.position.x, POV.cam.position.y, POV.cam.position.z],
      droneOn: DRONE.on, rise: DRONE.rise
    })""")
    print("INIT", json.dumps(info, ensure_ascii=False))
    pg.screenshot(path="/workspace/luzhou-map/screenshots/v6_init_3m.png")
    # panorama button still goes high
    pg.click("#lz-overview")
    pg.evaluate("() => new Promise(r => { let i=0; const f=()=>{ if(++i>=8) r(); else requestAnimationFrame(f); }; requestAnimationFrame(f); })")
    ov = pg.evaluate("() => ({ p: DRONE.p.slice(), alt: document.getElementById('drone-alt').textContent })")
    print("OVERVIEW", json.dumps(ov, ensure_ascii=False))
    print("ERRORS", len(errors), errors[:6])
    b.close()
httpd.shutdown()

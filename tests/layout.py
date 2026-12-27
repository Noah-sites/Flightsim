"""Real-time desktop, tablet and phone UI smoke tests. Run from repo root."""
import http.server
import os
import shutil
import threading
from playwright.sync_api import sync_playwright

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME") or shutil.which("chromium"),
                                 args=["--no-sandbox", "--enable-unsafe-swiftshader"])
    for width, height, touch in [(1440,960,False), (1024,768,True), (390,844,True), (844,390,True)]:
        tab = browser.new_page(viewport={"width":width,"height":height}, has_touch=touch, is_mobile=touch)
        tab.set_default_timeout(6000)
        tab.set_default_navigation_timeout(20000)
        errors = []
        tab.on("pageerror", lambda error: errors.append(str(error)))
        tab.add_init_script("localStorage.setItem('flightsim-distance','5000')")
        tab.goto(f"http://127.0.0.1:{server.server_port}/")
        ev = tab.evaluate
        press = tab.tap if touch else tab.click
        tab.wait_for_function("p.log.time > .1")
        if touch:
            press('[data-hold=down]')
            assert ev("!keys.up && touchControlKey('down',mobilePad)==='up'")
        else:
            tab.keyboard.down("s")
            tab.wait_for_function("controls.pitch>.04")
            tab.keyboard.up("s")
            tab.keyboard.press("Enter")
            assert ev("!!p.initialGlide")
        assert ev("cameraMode===1")
        press("#camera")
        assert ev("cameraMode===2")
        press("#miniToggle")
        assert tab.is_visible("#miniPanel")
        press("#miniToggle")
        assert not tab.is_visible("#flightHud")
        press("#hudToggle")
        assert tab.is_visible("#flightHud")
        assert ev("""()=>{const strip=$('flightHud').getBoundingClientRect(),screen=c.getBoundingClientRect();
         return Math.abs((strip.left+strip.right)-(screen.left+screen.right))<2
          && strip.top>screen.top && strip.right<=screen.right}""")
        press("#hudStickToggle")
        assert tab.is_visible("#hudStick")
        ev("""()=>{const turn=$('hudStick').querySelector('[data-hold=yawRight]');
         turn.dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,pointerType:'touch'}));
         if(!controlHeld('yawRight'))throw Error('HUD rudder did not engage');
         turn.dispatchEvent(new PointerEvent('pointercancel',{pointerId:7,pointerType:'touch'}));
         if(controlHeld('yawRight'))throw Error('HUD rudder stuck');}""")
        press("#hudStickToggle")
        press('[data-hud="gear"]')
        assert ev("!p.gear")
        press("#fullscreenToggle")
        tab.wait_for_function("flightExpanded && document.querySelector('#fullControls').offsetWidth>0")
        assert tab.is_visible("#flightHud")
        assert ev("$('flightHud').getBoundingClientRect().top >= $('flightViewTools').getBoundingClientRect().bottom")
        tab.wait_for_function("""()=>{const r=c.getBoundingClientRect();
         return r.left>=-1 && r.top>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1 && r.height>80}""")
        print(width, height, "touch", touch, "native", ev("!!nativeFullscreen()"),
              "canvas", tab.locator("#flightview").bounding_box(),flush=True)
        press("#fullControls")
        press("#fullControls")
        press("#fullscreenToggle")
        tab.wait_for_function("!flightExpanded")
        if not touch:
            tab.reload()
            assert tab.is_visible("#flightHud")
        press("#hudToggle")
        assert not tab.is_visible("#flightHud")
        assert not errors, errors
        tab.close()
    browser.close()
server.shutdown()

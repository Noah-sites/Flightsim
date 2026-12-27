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
        assert tab.is_visible("#throttleHud")
        assert tab.is_visible("#spoolMarker")
        press("#expandControls")
        assert tab.get_by_role("dialog", name="Controls").is_visible()
        assert tab.locator("[data-binding]").count() == ev("Object.keys(settings.bindings).length")
        assert ev("""()=>{
          for(const craft of ['737','rocket']){
           const previous=aircraft;aircraft=craft;
           const scope=rocket()?'rocket':'plane';
           const correct=Object.keys(defaultBindings)
            .filter(action=>['all',scope].includes(bindingDefinitions[action].scope))
            .every(action=>getAction(settings.bindings[action])===action);
           aircraft=previous;
           if(!correct)return false;
          }
          const legacy=loadBindings({throttleUp:'KeyH',mouse:'KeyN'});
          return legacy.throttleUp==='KeyH'&&legacy.taxiBackup!=='KeyH'&&legacy.mouse==='KeyN'&&legacy.miniToggle!=='KeyN';
        }""")
        saved_tick = ev("p.log.time")
        tab.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
        assert ev("p.log.time") == saved_tick
        press("#hudSetting")
        if not touch:
            press("[data-binding=throttleUp]")
            tab.keyboard.press("h")
            assert ev("settings.bindings.throttleUp==='KeyH'")
            assert tab.locator("#flightHud").get_by_text("H", exact=True).is_visible()
            press("[data-binding=gear]")
            tab.keyboard.press("ArrowLeft")
            assert tab.locator("[data-binding=rollLeft] kbd").inner_text() == "A"
            press("[data-binding=reverse]")
            tab.keyboard.press("Escape")
            assert tab.is_visible("#settings") and ev("rebinding===null")
        press("#closeControls")
        assert tab.is_visible("#flightHud")
        ev("""window.checkHudLayout=()=>{
         const rect=id=>$(id).getBoundingClientRect(),screen=c.getBoundingClientRect();
         const guide=rect('flightHud'),tools=rect('flightViewTools'),gauge=rect('throttleHud'),bar=rect('throttleMeter');
         const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
         return guide.left>=screen.left&&guide.left<=screen.left+10&&guide.top<screen.top+40&&!overlaps(guide,tools)
          && gauge.right<=screen.right&&gauge.right>=screen.right-10&&gauge.bottom<=screen.bottom&&gauge.bottom>=screen.bottom-10
          && bar.height>3*bar.width&&(!$('miniPanel').hidden?!overlaps(gauge,rect('miniPanel'))&&!overlaps(guide,rect('miniPanel')):true)
          && (!$('gateFlightControls').hidden?!overlaps(gauge,rect('gateFlightControls')):true)
          && (!$('mapTools').hidden?!overlaps(gauge,rect('mapTools')):true)
          && !!$('flightmode').closest('.systemreadout');
        }""")
        assert ev("checkHudLayout()")
        press("#miniToggle")
        assert ev("checkHudLayout()")
        press("#miniToggle")
        assert ev("""()=>{
         const initial=p.engine;
         p.engine=.2;updateThrottleDisplay();
         const low=$('spoolMarker').getBoundingClientRect().top;
         p.engine=.8;updateThrottleDisplay();
         const high=$('spoolMarker').getBoundingClientRect().top;
         p.engine=initial;updateThrottleDisplay();
         return low-high>$('throttleMeter').getBoundingClientRect().height*.5;
        }""")
        ev("""()=>{const turn=$('yawControls').querySelector('[data-hold=yawRight]');
         turn.dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,pointerType:'touch'}));
         if(!controlHeld('yawRight'))throw Error('Touch rudder did not engage');
         turn.dispatchEvent(new PointerEvent('pointercancel',{pointerId:7,pointerType:'touch'}));
         if(controlHeld('yawRight'))throw Error('Touch rudder stuck');}""")
        ev("beginAirportOps('gate')")
        assert tab.is_visible("#gateFlightControls") and ev("checkHudLayout()")
        assert tab.locator("#flightHud").get_by_text("Reverse", exact=True).is_visible()
        assert tab.locator("#flightHud").get_by_text("Back up (hold)", exact=True).is_visible()
        assert not tab.locator("#flightHud").get_by_text("Roll", exact=True).count()
        ev("reset('free')")
        assert tab.locator("#flightHud").get_by_text("Roll", exact=True).is_visible()
        assert not tab.locator("#flightHud").get_by_text("Reverse", exact=True).count()
        ev("aircraft='rocket';reset('launch');toggleOrbitMap()")
        assert tab.is_visible("#mapTools") and ev("checkHudLayout()")
        ev("aircraft='737'")
        ev("reset('landing')")
        press("#fullscreenToggle")
        tab.wait_for_function("flightExpanded && document.querySelector('#fullControls').offsetWidth>0")
        assert tab.is_visible("#flightHud")
        assert ev("checkHudLayout()")
        tab.wait_for_function("""()=>{const r=c.getBoundingClientRect();
         return r.left>=-1 && r.top>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1 && r.height>80}""")
        print(width, height, "touch", touch, "native", ev("!!nativeFullscreen()"),
              "canvas", tab.locator("#flightview").bounding_box(),flush=True)
        original_touch_visibility = tab.is_visible(".controls")
        press("#fullControls")
        assert tab.is_visible(".controls") != original_touch_visibility
        press("#fullControls")
        assert tab.is_visible(".controls") == original_touch_visibility
        press("#expandControls")
        assert tab.is_visible("#settings")
        press("#closeControls")
        press("#fullscreenToggle")
        tab.wait_for_function("!flightExpanded")
        if not touch:
            tab.reload()
            assert tab.is_visible("#flightHud")
            assert tab.locator("#flightHud").get_by_text("H", exact=True).is_visible()
        press("#expandControls")
        press("#hudSetting")
        press("#closeControls")
        assert not tab.is_visible("#flightHud")
        assert tab.is_visible("#throttleHud")
        if not touch:
            tab.select_option("#aircraftSelect", "hornet")
            tab.keyboard.press("5")
            assert ev("!!p.deck")
            tab.keyboard.press("7")
            assert ev("p.hook")
            tab.select_option("#aircraftSelect", "rocket")
            tab.locator("#flightview").click(position={"x":100,"y":100})
            tab.keyboard.press("m")
            assert ev("orbitMapOpen")
            tab.keyboard.press("Space")
            assert ev("p.ignited")
            tab.keyboard.press("o")
            assert ev("!p.autoStage")
        assert not errors, errors
        tab.close()
    browser.close()
server.shutdown()

import http.server,threading
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
import sys,os,shutil
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME') or ('/tmp/chromium' if os.path.exists('/tmp/chromium') else shutil.which('chromium')),args=['--no-sandbox','--enable-unsafe-swiftshader','--enable-precise-memory-info'])
 tab=b.new_page(viewport={'width':1180,'height':940},has_touch=True)
 errors=[]
 tab.on('pageerror',lambda e:errors.append(str(e)))
 tab.add_init_script('window.requestAnimationFrame=f=>window.tick=f')
 tab.goto(f'http://127.0.0.1:{server.server_port}/')
 ev=tab.evaluate
 assert not errors,errors
 ev("""window.runSteps=(n,collide=true)=>{for(let i=0;i<n&&!p.ended;i++){
 const before=pose();update(1/120,{pitch:0,roll:0,yaw:0,throttle:0,brake:false});if(collide&&!p.ended)collisionStep(before);
 afterStep(1/120);
 if(!Number.isFinite(p.x+p.y+p.z+p.v+p.pitch+p.roll))throw Error(aircraft+' invalid state')
 }};void 0""")
 suites=('airports','districts','aerial','frontage','gates','taxi','surfaces')
 if any(suite in sys.argv for suite in suites):
  from pathlib import Path
  for suite in suites:
   if suite in sys.argv:
    print(ev('()=>{'+Path(__file__).with_name(suite+'.js').read_text()+'}'),flush=True)
  if 'aerial' in sys.argv:
   for distance in ('45000','60000'):
    tab.select_option('#renderDistance',distance)
    assert ev('localStorage.getItem("flightsim-distance")')==distance
    tab.reload()
    assert tab.locator('#renderDistance').input_value()==ev('renderDistance')==distance
  assert not errors,errors
  b.close()
  sys.exit(0)
 if 'bench' in sys.argv:
  print('load ms',ev('performance.getEntriesByType("navigation")[0].loadEventEnd'))
  print(ev("""()=>{let out={};function bench(fn,n){let t=[];for(let i=0;i<n+3;i++){let s=performance.now();fn();if(i>=3)t.push(performance.now()-s)}return t.sort((a,b)=>a-b)[n>>1].toFixed(2)}
  for(let d of renderDistanceOptions){renderDistance=d;out[d]=bench(draw,7)}
  gpuMode='webgl';for(let d of ['5000','auto']){renderDistance=d;out['webgl-'+d]=bench(draw,7)};out.webglActive=gpuUsed;gpuMode='canvas';
  renderDistance='auto';out.physics=bench(()=>{reset('free');runSteps(120)},11);
  out.approach=bench(()=>{reset('landing');runSteps(120)},11);return out}"""),flush=True)
 if 'soak' in sys.argv:
  cdp=tab.context.new_cdp_session(tab)
  def heap(label):
   cdp.send('HeapProfiler.collectGarbage')
   print(label,round(cdp.send('Runtime.getHeapUsage')['usedSize']/1e6,2),ev('tape.count'),flush=True)
  ev("renderDistance='5000';reset('free');toggleDirector();runSteps(8)")
  heap('startup')
  for i in range(5):
   ev("runSteps(7200);enterReplay();chooseFrame(300);drawReplay(0);leaveReplay()")
   assert ev("tape.count===901 && p.ap && !p.crashing")
   heap('minute '+str(i+1))
  for i in range(3):
   ev("""()=>{for(let j=0;j<5;j++){
    reset('free');damageEngine(0,.9);runSteps(360);p.y=18;crash('test');runSteps(480);
    enterReplay();chooseFrame(60);drawReplay(0);leaveReplay();
   }}""")
   heap('crashes '+str((i+1)*5))
  ev("reset('free');draw()")
  assert ev("!tape.count && !p.debris && !p.damageFX && !p.groundMarks")
  heap('reset')
  assert not errors,errors
  b.close()
  sys.exit(0)
 if 'profile' in sys.argv:
  from pathlib import Path
  print(ev('()=>{'+Path(__file__).with_name('profile.js').read_text()+'}'),flush=True)
  b.close()
  sys.exit(0)
 tab.mouse.click(200,300)
 ev('unlockAudio()')
 tab.wait_for_function("boomAudio?.state==='running'",polling=50,timeout=3000)
 print('737 handling passed',ev('()=>{'+open('tests/handling.js').read()+'}'),flush=True)
 if 'handling' in sys.argv:
  assert not errors,errors
  b.close()
  sys.exit(0)
 ev('()=>{'+open('tests/flight.js').read()+'}')
 print('Flight regression suite passed',flush=True)
 for arg in sys.argv[1:]:
  if arg.endswith('.js'):print(ev('()=>{'+open(arg).read()+'}'))
  if arg.endswith('.png'):tab.screenshot(path=arg)
 print("draw ms",ev("frameDiagnostics.ms.toFixed(1)"))
 print('heap MB' ,round(ev('performance.memory.usedJSHeapSize/1e6'),2))
 assert not errors,errors
 b.close()

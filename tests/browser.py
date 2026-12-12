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
 if 'bench' in sys.argv:
  print('load ms',ev('performance.getEntriesByType("navigation")[0].loadEventEnd'))
  print(ev("""()=>{let out={};function bench(fn,n){let t=[];for(let i=0;i<n+3;i++){let s=performance.now();fn();if(i>=3)t.push(performance.now()-s)}return t.sort((a,b)=>a-b)[n>>1].toFixed(2)}
  for(let d of renderDistanceOptions){renderDistance=d;out[d]=bench(draw,7)}
  renderDistance='auto';out.physics=bench(()=>{reset('free');runSteps(120)},11);
  out.approach=bench(()=>{reset('landing');runSteps(120)},11);return out}"""),flush=True)
 tab.mouse.click(200,300)
 ev('unlockAudio()')
 tab.wait_for_function("boomAudio?.state==='running'",polling=50,timeout=3000)
 ev('()=>{'+open('tests/flight.js').read()+'}')
 print('Flight regression suite passed',flush=True)
 for arg in sys.argv[1:]:
  if arg.endswith('.js'):print(ev('()=>{'+open(arg).read()+'}'))
  if arg.endswith('.png'):tab.screenshot(path=arg)
 print("draw ms",ev("frameDiagnostics.ms.toFixed(1)"))
 print('heap MB' ,round(ev('performance.memory.usedJSHeapSize/1e6'),2))
 assert not errors,errors
 b.close()

"""Elevation range and browser loader tests. Run with Python 3, Playwright and Chromium."""
import base64, hashlib, http.server, functools, pathlib, shutil, struct, sys, threading, unittest
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'tools'))
from survey_packet import cm, encode_cm, encode_metres, LOW, HIGH, NODATA
folder = root / 'dist/surveyed-terrain'
sha = lambda b: hashlib.sha256(b).hexdigest()
rows = [(0,-32768,32767),(1,32768,65535),(2,65536,85000),(3,93400,95700),
        (4,95700,-1),(5,0,0),(6,85000,93400),(17999,HIGH,LOW)]

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

class Ranges(unittest.TestCase):
    def test_limits(self):
        raw, spec = encode_cm(rows)
        self.assertEqual(spec,[88,sha(raw),2])
        self.assertEqual(raw[:8],b'STP2\x08\x00\x00\x00')
        self.assertEqual(list(struct.iter_unpack('<Hii',raw[8:])),rows)
        self.assertEqual(encode_metres([(i,a/100,b/100) for i,a,b in rows]),(raw,spec))
        self.assertEqual(cm(1.005),100)
        self.assertEqual(cm(-1.015),-102)
    def test_reject(self):
        for bad in [True,None,1.2,float('nan'),float('inf'),-float('inf'),HIGH+1,LOW-1,NODATA,10**200]:
            for row in [(bad,0,0),(0,bad,0),(0,0,bad)]:
                self.assertRaises(ValueError,encode_cm,[row])
        for bad in [None,True,'1',float('nan'),float('inf'),-float('inf'),-9999,21474836.471,-21474836.481,10**400]:
            self.assertRaises(ValueError,cm,bad)
        for bad in [[],[(18000,0,0)],[(-1,0,0)],rows[:2]*2,[rows[1],rows[1]]]:
            self.assertRaises(ValueError,encode_cm,bad)
    def test_fixtures(self):
        total=0
        for p in folder.glob('*.bin'):
            raw=p.read_bytes()
            fmt='<Hhh' if p.stem.startswith('12SW') else '<HHH'
            records=list(struct.iter_unpack(fmt,raw))
            self.assertEqual(b''.join(struct.pack(fmt,*r) for r in records),raw)
            self.assertEqual(list(struct.iter_unpack('<Hii',encode_cm(records)[0][8:])),records)
            total+=len(records)
        self.assertEqual(total,52675)
    def exercise(self,embedded):
        handler=functools.partial(Quiet,directory=str(folder))
        srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),handler)
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        self.addCleanup(srv.server_close)
        self.addCleanup(srv.shutdown)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
            page=browser.new_page(viewport={'width':390,'height':830})
            errors=[];requests=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('request',lambda r:requests.append(r.url))
            page.goto('http://127.0.0.1:%s/'%srv.server_port+('Surveyed-Terrain.html' if embedded else 'index.html'))
            page.wait_for_function("phase==='ready'")
            requests.clear()
            if embedded: page.context.set_offline(True)
            for idx in range(12):
                if idx:page.select_option('#region',index=idx)
                page.wait_for_function("phase==='ready'")
                keys,actual=page.evaluate("""()=>[area.keys,Array.from(data[0].keys()).filter(i=>Number.isFinite(data[0][i])).map(i=>[i,...data.map(v=>Math.round(v[i]*100))])]""")
                expect=[]
                for j,key in enumerate(keys):
                    fmt='<Hhh' if key.startswith('12SW') else '<HHH'
                    for i,a,b in struct.iter_unpack(fmt,(folder/(key+'.bin')).read_bytes()):
                        expect.append([i//150*150*len(keys)+j*150+i%150,a,b])
                self.assertEqual(actual,sorted(expect))
            raw,spec=encode_cm(rows)
            page.route('**/TEST.bin',lambda route:route.fulfill(body=payload,content_type='application/octet-stream') if payload else route.fulfill(status=404))
            def trial(buf,version=2):
                nonlocal payload
                payload=buf
                meta=[len(buf),sha(buf)]+([] if version is None else [version])
                return page.evaluate("""async ([spec,str])=>{
                  meta.TEST=spec;if(str!==null)embedded.TEST=str;
                  areas[sel.selectedIndex]={keys:['TEST'],line:0,probe:4,ceiling:1000,floor:-350,ticks:[0,500,1000]};
                  await load();return [phase,data===null,X.disabled,Y.disabled,$('status').textContent]
                }""",[meta,base64.b64encode(buf).decode() if embedded else None])
            payload=b''
            self.assertEqual(trial(raw)[:4],['ready',False,False,False])
            self.assertIn('Δ +957.01 m',page.inner_text('#state'))
            self.assertEqual(page.evaluate("ids=>ids.map(i=>[i,...data.map(v=>Math.round(v[i]*100))])",[r[0] for r in rows]),list(map(list,rows)))
            self.assertTrue(page.evaluate("()=>data.every(v=>Number.isNaN(v[7]))"))
            self.assertIn('Δ -23.00 m',page.evaluate("()=>{X.value=3;paint();return $('state').textContent}"))
            header=lambda n:struct.pack('<4sI',b'STP2',n)
            for buf,v in [(raw,3),(raw,None),(raw[:-1],2),(raw[:-10],2),(raw+b'x',2),(header(0),2),
                          (b'STP3'+raw[4:],2),(header(1)+struct.pack('<Hii',18000,0,0),2),
                          (header(2)+raw[8:18]*2,2),(header(2)+raw[18:28]+raw[8:18],2),
                          (header(1)+struct.pack('<Hii',1,NODATA,0),2),(b'',2)]:
                state=trial(buf,v)
                self.assertEqual(state[:4],['error',True,True,True])
                self.assertIn('No substitute',state[4])
            self.assertEqual(trial(raw)[0],'ready')
            self.assertTrue(page.evaluate("""async()=>{meta.TEST[1]='0'.repeat(64);await load();return phase==='error'&&data===null}"""))
            self.assertEqual(trial(raw)[0],'ready')
            self.assertTrue(page.evaluate("""async()=>{meta.ABSENT=meta.TEST;area.keys.push('ABSENT');await load();return phase==='error'&&data===null}"""))
            self.assertEqual(trial(raw)[0],'ready')
            self.assertEqual(errors,[])
            if embedded:self.assertEqual(requests,[])
            browser.close()
    def test_hosted(self):self.exercise(False)
    def test_embedded(self):self.exercise(True)

if __name__=='__main__':unittest.main(verbosity=2)

'use strict';
/* Native release checks for the Blue House adapter. Node 24 + already-installed Chrome. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process');
const {pathToFileURL}=require('node:url'),{inflateRawSync,deflateRawSync,crc32}=require('node:zlib');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');

const ROOT=path.resolve(process.env.HARBOUR_TEST_ROOT||path.join(__dirname,'..'));
const STANDALONE='Harbour-Dispatch-Split-Shift.html',CLASSROOM='Harbour-Dispatch-Classroom.zip';
const PROOF_KEY='harbour.map.display',PLACE='blue-house-wan-chai';
// Windows software-rendered terrain can take longer to start than the hosted Linux runner.
// Change waiting budgets only. Keep all assertions, inputs and the Linux limits intact.
const waitBudget=ms=>process.platform==='win32'?ms*4:ms;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
// Allow more time for first contact on a loaded CI runner, not for UI assertions.
const cdpSetupMethods=new Set(['Target.createTarget','Target.attachToTarget','Target.setAutoAttach','Page.enable','Runtime.enable','Network.enable','Page.bringToFront','Emulation.setDeviceMetricsOverride','Emulation.setTouchEmulationEnabled','Page.addScriptToEvaluateOnNewDocument']);
const chromeStartupError=(cause,log)=>new Error(`Chrome DevTools startup failed: ${cause?.message??cause}${log?'\n'+log:''}`,{cause});

function classroomMap(z, name=STANDALONE) {
  // Classic ZIP, no archive extraction: only read the exact known member.
  let footer=-1;
  for(let i=z.length-22;i>=Math.max(0,z.length-65557);i--)
    if(z.readUInt32LE(i)===0x06054b50&&i+22+z.readUInt16LE(i+20)===z.length){footer=i;break}
  assert.ok(footer>=0,'ZIP footer not found');assert.equal(z.readUInt16LE(footer+4),0);assert.equal(z.readUInt16LE(footer+6),0);
  const count=z.readUInt16LE(footer+10);
  assert.equal(z.readUInt16LE(footer+8),count);
  let at=z.readUInt32LE(footer+16),centralEnd=at+z.readUInt32LE(footer+12),proposal=null;
  assert.equal(centralEnd,footer);
  for(let i=0;i<count;i++){
    assert.ok(at+46<=centralEnd);assert.equal(z.readUInt32LE(at),0x02014b50);
    const length=z.readUInt16LE(at+28),extra=z.readUInt16LE(at+30),comment=z.readUInt16LE(at+32);
    const until=at+46+length+extra+comment;assert.ok(until<=centralEnd);
    if(z.toString('utf8',at+46,at+46+length)===name){
      assert.equal(proposal,null,'Duplicate exact classroom member');
      const size=z.readUInt32LE(at+20),full=z.readUInt32LE(at+24),method=z.readUInt16LE(at+10),start=z.readUInt32LE(at+42);
      assert.ok(!(z.readUInt16LE(at+8)&1),'Encrypted classroom member');
      assert.ok(full<=65*1024*1024&&start+30<=at);assert.equal(z.readUInt32LE(start),0x04034b50);
      assert.equal(z.readUInt16LE(start+8),method);assert.equal(z.toString('utf8',start+30,start+30+z.readUInt16LE(start+26)),name);
      const body=start+30+z.readUInt16LE(start+26)+z.readUInt16LE(start+28);
      assert.ok(body+size<=at);
      const packed=z.subarray(body,body+size);
      if(method===0)proposal=packed;
      else if(method===8)proposal=inflateRawSync(packed,{maxOutputLength:65*1024*1024});
      else assert.fail('Unsupported classroom ZIP compression '+method);
      assert.equal(proposal.byteLength,full);assert.equal(crc32(proposal),z.readUInt32LE(at+16),'Classroom map CRC mismatch');
    }
    at=until;
  }
  assert.equal(at,centralEnd);assert.ok(proposal,'Expected classroom map member missing');return proposal;
}
// The new ZIP must match the independently rebuilt archive exactly; removing only
// the two chart rules must recover each signed parent map byte-for-byte.
const oldChartZip='3f06cce23a0d0e123196a91ca37a78c83936dc38aca6dc1ada605dce7ff9a910';
const newChartZip='8f298ac20289d36294d3fcd7209f4f04900298c6dc7e84665dcd2c64f79f933c';
function checkedClassroom(bytes){
  let actual=sha(bytes);
  const shores=actual==='ef029952f14f901ddf13b331581b0fd4f189dca49367f72a21dc3f16fa99f4ec';
  if(shores)actual='1515f4fc063c3f48368d4e2df9d7c09e7730e586ce8f1221fa72408acdfdc794';
  const yantian=actual==='1515f4fc063c3f48368d4e2df9d7c09e7730e586ce8f1221fa72408acdfdc794';
  if(yantian)actual='4243a99cecc902fc6dcde3ccd27b980da3857ee7a3aeedd0247d6e9822362797';
  const survey=actual==='4243a99cecc902fc6dcde3ccd27b980da3857ee7a3aeedd0247d6e9822362797';
  if(survey)actual='2d41b2e8efa26bc73d3d78ec5280200f2f387a048b5805a7310dc880d20cfc74';
  const lantau=actual==='2d41b2e8efa26bc73d3d78ec5280200f2f387a048b5805a7310dc880d20cfc74';
  if(lantau)actual='9a2f1ce11ad00acd423c3146193c5c07e8d44c81faeee79ffad8b6baf8dcde95';
  const universities=actual==='9a2f1ce11ad00acd423c3146193c5c07e8d44c81faeee79ffad8b6baf8dcde95'||actual==='628d768d33767b515dba7b1e6dd793ce1e732cc373ebc8efe51ba0905dc8e352'||actual==='6e8a20d1e85fbbb9a8132e755f2c76592da8fb5057aa0075ad455c1e9aa6ce11'||actual==='384720c79e1e80b44f2dcfa050b73c53e6ecf843e8335ff6b10bfa47af4111f8'||actual==='d6b263a5eb314a9fba63897ced071b6876bc83ed99d8b11cd9902dac6fc868bd'||actual==='bfc8d1e4c02cc1345ab338253371a02d082cfab6b3ee205d107389af36c3b19f'||actual==='7d2641d454f97db616a2855cddc184ec3eab0e6b77295d719d3a6532795ec24f'||actual==='059f6da10ecf7156815e0cb6760d79926ad70e58484c1d21ff8dbe576044e9ba'||actual==='4d65c7f89688d8cdce7b2521ef18f42c931b17cc030277fce775591cf80003da'||actual==='e680a94e64eb580d4f73eebe512dfb1504d1e9a195af972728a29d7868bdc40b';
  const polyu=universities||actual==='a172ab33b17de6612797533f3450ce9b2e24044e6573336fbacc57de11e562c6';
  const labels=polyu||actual==='898ebed4e7f38e316c990d3fc1487cbecc9a65abc1f5854fb6fe4ec9fdddc01a';
  const guide=labels||actual==='62124de85bfe6807b133f31ae710c7d4756037fde1757d7745e6bd1ce781d374';
  const bridesPool=guide||actual==='c5454e0399e6f95af727ccd85e2de508c87dd1f9129f1d37bce2612203023643';
  const finder=bridesPool||actual==='0f06e81ee902976b0b5f810b38ec4e3688e7dc087f50bd04aca715e5b5457766';
  const memorial=finder||actual==='d6313356af6972527b9025f1086537d98b19424443d005e955b971504987e12f';
  if(memorial)actual='1464b4a44cdfb0bc505cf4731492022e4ac568e4cefd7308579a3bccb6f40ba9';
  const original='cd9d9b3082ebe8d1d9b071c328b42c5fffcbdbe382adf2221f1bee9160a768e4',rescue='86b177a5041a62a4e76037e7e54fe9562d46b5af5fc381fcb75ec10ec8c281da';
  if(actual===oldChartZip){assert.equal(sha(classroomMap(bytes)),original);assert.equal(sha(classroomMap(bytes,'Mountain-Rescue-Map.html')),rescue);return;}
  const pending=actual==='1464b4a44cdfb0bc505cf4731492022e4ac568e4cefd7308579a3bccb6f40ba9';
  const cuhk=pending||actual==='2d40767085a3fb06bd6cf3f0e30e26cf3e38f06754db6bfcad19e40a724721cb';
  if(!cuhk)assert.equal(actual,newChartZip,'Unknown classroom ZIP');
  const restore=require('./helpers/pre-moonlit.cjs').beforeHillsideRings;
  for(const [name,fresh,parent] of [[STANDALONE,'2591b89baae2a27d617c6ebc42dfc47e616776e3fa1158d641c289fce4e3640d',original],['Mountain-Rescue-Map.html','35b9eadf0be57ff4c8b2f39683bb7619b3914e63206e67525336990ad0387eed',rescue]]){
    let b=classroomMap(bytes,name);
    if(lantau&&name==='Mountain-Rescue-Map.html'){
      b=Buffer.from(require('./helpers/pre-lantau-hills.cjs').strip('standalone',b));
      assert.equal(sha(b),'9291c488139e17e2093ba659d0d9c51b9b231d08e622865c63c169c5d944e282');
    }
    if(polyu){
      if(universities)b=Buffer.from(require('./helpers/pre-polyu-guide.cjs').beforeUniversities('standalone',b));
      assert.equal(sha(b),name===STANDALONE?'2993512d781760ad93a4fcc726191de2a21ec80f79ac42076cd4dd218b75ccf4':'937db7a13e37c419f5a810c1ffb7833f71de1bd1d89312eb3a21bd1c5b79e3e7');
      b=Buffer.from(require('./helpers/pre-polyu-guide.cjs').restore('standalone',b));
    }
    if(labels){
      assert.equal(sha(b),name===STANDALONE?'d43d53495eb376092d6905f2086e2641f9bb158bb7fc402b81591f28ebdebb9d':'5bd2ad39887b10400972ea0d46e4f069a2a09db5ffb7239abf8f6b81cf2a05d0');
      b=Buffer.from(require('./helpers/pre-cuhk-guide.cjs').beforeLabels('standalone',b));
    }
    if(guide){
      assert.equal(sha(b),name===STANDALONE?'de4860193014cf2cc71b5877b1e7b5b9c53875d064f738dc151b13684111e4b6':'44446ea231ab66b1f1795cc5862a34416df4642f82d03912facf105a2531137d');
      b=Buffer.from(require('./helpers/pre-cuhk-guide.cjs')('standalone',b));
    }
    if(bridesPool){
      assert.equal(sha(b),name===STANDALONE?'842b3edf345b9bbdd4adf1110c2fc9b6d214b0c82f227439d5d5791d5bd20e89':'78cee6390870422be4d5fb98b612d02f97a2bca7e839fc7999303d8f8a17fbba');
      b=Buffer.from(require('./helpers/pre-cuhk-water.cjs').beforeBridesPool('standalone',b));
    }
    if(finder){
      assert.equal(sha(b),name===STANDALONE?'7e654edf99b0a6be17456fc3fe14169cfa4d920a78e117bdf4589e9ab1c60c3b':'a82356e95abb66b2bfb609d6726231ebc393454559ee91b8c13fd7b476750b8e');
      b=Buffer.from(require('./helpers/pre-cuhk-water.cjs').beforeFinder('standalone',b));
    }
    if(memorial){
      assert.equal(sha(b),name===STANDALONE?'889377728040eff5fd5199a83c1d1ef525dfd45bc24b235ac1c8b9a00d700b99':'3f03dff99e9a4cbbb2d62a12a0700b2c2309b6d9a9d99b511e431df3132a5fd5');
      b=Buffer.from(require('./helpers/pre-cuhk-water.cjs').beforeMemorial('standalone',b));
    }
    if(pending){
      assert.equal(sha(b),name===STANDALONE?'ed7b62dffd1f91ca31668060e0c624db42b1ff80ffdff722902269783dadcfd8':'1fb681eddeb26790d2d8e1d52733ffa462d338a20836c580a154ed9063e0cffb');
      b=Buffer.from(require('./helpers/pre-moonlit.cjs').beforeEarlyChoice(b));
    }
    if(cuhk){
      assert.equal(sha(b),name===STANDALONE?'3eff8a4d4ec48dc109659035d4cceba85dedf6fee0d09dcb9f3a5a89930a1bd3':'65e64088e5c8778cdb2644bafc7172ebf43ad086bbcf1c89a06490e4e5a1b12e');
      const cuhkProof=require('./helpers/pre-cuhk-water.cjs');
      b=Buffer.from(cuhkProof.beforeCUHKOnly('standalone',b));
    }
    assert.equal(sha(b),fresh);assert.equal(sha(restore(b)),parent,'Original map must be fully recoverable');
  }
}
function zipFixture(name,body,method=8) {
  const n=Buffer.from(name),raw=Buffer.from(body),zip=method===8?deflateRawSync(raw):raw;
  const hdr=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
  hdr.writeUInt32LE(0x04034b50);hdr.writeUInt16LE(method,8);hdr.writeUInt16LE(n.length,26);
  central.writeUInt32LE(0x02014b50);central.writeUInt16LE(method,10);central.writeUInt32LE(crc32(raw),16);central.writeUInt32LE(zip.length,20);
  central.writeUInt32LE(raw.length,24);central.writeUInt16LE(n.length,28);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);
  end.writeUInt32LE(central.length+n.length,12);end.writeUInt32LE(hdr.length+n.length+zip.length,16);
  return Buffer.concat([hdr,n,zip,central,n,end]);
}
function candidateUrl(origin,lang,place=PLACE,entry='explore.html'){
  // These legacy scenarios operate the original toolbar, finder and inspector.
  const url=new URL('/dist/'+entry,origin);
  if(entry==='explore.html')url.searchParams.set('classic','1');
  url.searchParams.set('lang',lang);
  if(place)url.searchParams.set('place',place);
  url.hash='scene';return url.href;
}
function privateFileUrl(file,lang) {
  const url=pathToFileURL(file);url.searchParams.set('lang',lang);url.searchParams.set('place',PLACE);url.hash='scene';return url.href;
}
test('Chrome startup preserves the original read-only timeout and runner diagnostics',()=>{
  const cause=new DOMException('DevTools did not respond','TimeoutError');
  const err=chromeStartupError(cause,'Chrome runner diagnostic');
  assert.equal(err.cause,cause);
  assert.equal(cause.message,'DevTools did not respond');
  assert.match(err.message,/DevTools did not respond\nChrome runner diagnostic/);
});

test('native helpers build the literal Explorer deep link and extract only the exact classroom member',()=>{
  assert.equal(candidateUrl('http://127.0.0.1:8000','zh-HK'),'http://127.0.0.1:8000/dist/explore.html?classic=1&lang=zh-HK&place=blue-house-wan-chai#scene');
  assert.equal(candidateUrl('http://127.0.0.1:8000','en',PLACE,'index.html'),'http://127.0.0.1:8000/dist/index.html?lang=en&place=blue-house-wan-chai#scene');
  assert.match(privateFileUrl('/tmp/my offline.html','en'),/my%20offline\.html\?lang=en&place=blue-house-wan-chai#scene$/);
  const html='<!doctype html><title>small native CI fixture</title>\n';
  for(const m of [0,8])assert.equal(classroomMap(zipFixture(STANDALONE,html,m)).toString(),html);
  assert.throws(()=>classroomMap(zipFixture('other.html',html)),/missing/);
  assert.throws(()=>classroomMap(Buffer.from('invalid')),/footer/);
  const evil=zipFixture(STANDALONE,html,0);evil[30+Buffer.byteLength(STANDALONE)]^=255;assert.throws(()=>classroomMap(evil),/CRC/);
  if(process.env.HARBOUR_CLASSROOM_FIXTURE)checkedClassroom(fs.readFileSync(process.env.HARBOUR_CLASSROOM_FIXTURE));
});

function chromePath() {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  for(const name of [process.env.CHROME_BIN,'google-chrome','google-chrome-stable','chromium','chromium-browser'].filter(Boolean)){
    const r=spawnSync(name,['--version'],{stdio:'ignore',timeout:3000});
    if(r.status===0)return name;
  }
  throw new Error('Native Blue House smoke requires an already-installed Chrome/Chromium; did not download anything');
}
function localServer(beforeSend=null) {
  const mime={'.js':'text/javascript;charset=utf-8','.mjs':'text/javascript;charset=utf-8','.html':'text/html;charset=utf-8','.json':'application/json','.css':'text/css;charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.zip':'application/zip'};
  return http.createServer(async(req,res)=>{
    try {
      const u=new URL(req.url,'http://127.0.0.1');const f=path.resolve(ROOT,'.'+decodeURIComponent(u.pathname));
      if(!f.startsWith(ROOT+path.sep)||!f.startsWith(path.join(ROOT,'dist')+path.sep)||!fs.statSync(f).isFile()){res.writeHead(404).end();return}
      if(beforeSend)await beforeSend(u);
      if(res.destroyed)return;
      res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});
      const readable=fs.createReadStream(f);readable.on('error',()=>res.destroy());readable.pipe(res);
    }catch{res.writeHead(404).end()}
  });
}
async function until(fn,label,ms=10000) {
  const stop=Date.now()+waitBudget(ms);let fail;
  do {try{let a=await fn();if(a)return a}catch(e){fail=e}await delay(40)}while(Date.now()<stop);
  throw new Error(label+(fail?' ('+fail.message+')':''));
}
function client(socket) {
  let next=0;const pending=new Map(),contexts=new Map(),sessions=new Set(),requests=[];
  socket.addEventListener('message',event=>{
    const m=JSON.parse(event.data);
    if(m.id&&pending.has(m.id)){
      const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);
      if(m.error)p.reject(new Error(p.method+': '+m.error.message));else p.resolve(m.result||{});
      return;
    }
    const id=m.sessionId||'';
    if(m.method==='Runtime.executionContextCreated'){
      const c=m.params.context;
      if(c.auxData?.isDefault&&c.auxData.frameId)contexts.set(c.auxData.frameId,{id:c.id,session:id});
    }else if(m.method==='Runtime.executionContextsCleared'){
      for(const [key,value] of contexts)if(value.session===id)contexts.delete(key);
    }else if(m.method==='Runtime.executionContextDestroyed'){
      for(const [key,value] of contexts)if(value.session===id&&value.id===m.params.executionContextId)contexts.delete(key);
    }else if(m.method==='Target.attachedToTarget'){
      const info=m.params.targetInfo,child=m.params.sessionId;
      if(info.type==='iframe'){
        sessions.add(child);
        void Promise.allSettled([send('Runtime.enable',{},child),send('Network.enable',{},child)]);
        if(m.params.waitingForDebugger)void send('Runtime.runIfWaitingForDebugger',{},child).catch(()=>{});
      }
    }else if(m.method==='Target.detachedFromTarget'){
      sessions.delete(m.params.sessionId);
      for(const [key,value] of contexts)if(value.session===m.params.sessionId)contexts.delete(key);
    }else if(m.method==='Network.requestWillBeSent')requests.push(m.params.request.url);
  });
  function send(method,params={},session=''){
    return new Promise((resolve,reject)=>{
      const id=++next;
      // Loaded CI renderers can stall while switching charts. Let the original
      // evaluation finish once, as it may change focus or selection.
      const setup=cdpSetupMethods.has(method)||method==='Input.dispatchTouchEvent';
      const timeout=waitBudget(method==='Runtime.evaluate'&&process.env.CI==='true'?45000:setup?35000:15000);
      const failure=new Error(method+' CDP timeout after '+timeout+'ms (command '+id+')');
      Error.captureStackTrace(failure,send);
      const timer=setTimeout(()=>{pending.delete(id);reject(failure)},timeout);timer.unref();
      pending.set(id,{resolve,reject,timer,method});
      try{socket.send(JSON.stringify({id,method,params,...(session?{sessionId:session}:{})}))}
      catch(e){pending.delete(id);clearTimeout(timer);reject(e)}
    });
  }
  socket.addEventListener('close',()=>{
    for(const p of pending.values()){clearTimeout(p.timer);p.reject(new Error(p.method+' socket closed'))}pending.clear()
  });
  return {send,contexts,sessions,requests};
}
async function openClient(binary,profile){
  const browser=spawn(binary,['--headless=new',...(process.platform==='win32'?[]:['--no-sandbox']),'--disable-dev-shm-usage','--no-first-run','--disable-default-apps','--disable-background-networking','--no-proxy-server',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,
    '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling',
    // Use native ANGLE on Windows. Keep the software renderer on headless Linux.
    ...(process.platform==='win32'?[]:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']),'about:blank'],
    {stdio:['ignore','ignore','pipe']});
  let log='';browser.stderr.on('data',b=>log=(log+b).slice(-3500));browser.on('error',e=>log+=(e.message+'\n'));
  let socket;
  try{
    const [port]=await until(()=>{const d=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').trim().split('\n');return d.length===2&&d},'Chrome did not open a debugging port',18000);
    const version=await(await fetch('http://127.0.0.1:'+port+'/json/version',{signal:AbortSignal.timeout(waitBudget(15000))})).json();
    socket=new WebSocket(version.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',()=>reject(Error('CDP WebSocket failed')),{once:true})});
    const c=client(socket);
    const {targetId}=await c.send('Target.createTarget',{url:'about:blank'});
    const {sessionId}=await c.send('Target.attachToTarget',{targetId,flatten:true});
    const send=(m,p={})=>c.send(m,p,sessionId);
    await send('Target.setAutoAttach',{autoAttach:true,waitForDebuggerOnStart:false,flatten:true});
    await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
    await send('Page.bringToFront');
    return {browser,socket,c,send,sessionId,log:()=>log};
  }catch(e){socket?.close();browser.kill('SIGKILL');throw chromeStartupError(e,log)}
}
// Ask Chrome to shut down its renderer/GPU children before removing the profile.
async function closeClient(d){
  if(!d)return;
  const {browser,socket,c}=d;
  if(browser.exitCode===null&&browser.signalCode===null){
    const exited=new Promise(resolve=>browser.once('exit',()=>resolve(true)));
    void c.send('Browser.close').catch(()=>{});
    if(!await Promise.race([exited,delay(2500).then(()=>false)])){
      browser.kill('SIGTERM');
      if(!await Promise.race([exited,delay(1200).then(()=>false)])){
        browser.kill('SIGKILL');
        await Promise.race([exited,delay(1500)]);
      }
    }
  }
  socket.close();
}
async function ev(d,expression,context=null){
  const r=await d.c.send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,...(context?{contextId:context.id}:{})},context?.session||d.sessionId);
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text||expression.slice(0,160));
  return r.result.value;
}
const settings=lang=>({en:['Inspect Blue House in 3D','Blue House site model','Close site model','Blue House, Wan Chai'],
  'zh-HK':['查看藍屋立體模型','藍屋立體模型','關閉立體模型','灣仔藍屋'],
  'zh-CN':['查看蓝屋三维模型','蓝屋三维模型','关闭三维模型','湾仔蓝屋']})[lang];
const locatePlace=async(d,url,lang,explorer=true)=>{
  const {errorText}=await d.send('Page.navigate',{url});assert.ok(!errorText,errorText);
  await until(()=>ev(d,`document.readyState==='complete'&&location.href===${JSON.stringify(url)}&&document.documentElement.lang===${JSON.stringify(lang)}&&
    ${explorer?"document.documentElement.dataset.page==='explorer'&&":""}document.getElementById('scene')?.dataset.northPlace==='blue-house-wan-chai'&&
    document.getElementById('scene')?.dataset.orbit==='false'&&document.getElementById('view-2d')?.getAttribute('aria-pressed')==='true'&&
    !document.getElementById('blue-house-site-open')?.hidden&&document.getElementById('blue-house-site-open')?.getClientRects().length>0`),'Blue House 2D route did not settle: '+url,30000);
};
async function stable(d){await ev(d,'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')}
async function browserHistory(d) {
  const h=await d.send('Page.getNavigationHistory');
  return {currentIndex:h.currentIndex,entries:h.entries.map(a=>[a.id,a.url,a.transitionType])};
}
function snapshot(d) {
  return ev(d,`(()=>{const get=id=>document.getElementById(id),s=get('scene');let pref=null;
    try{pref=localStorage.getItem(${JSON.stringify(PROOF_KEY)})}catch{}
    const v=id=>get(id)?.textContent??null;
    return {url:location.href,length:history.length,hist:history.state,pref,place:s.dataset.northPlace,orbit:s.dataset.orbit,
      select:get('place-select').value,view:['view-2d','view-3d','view-first'].map(id=>get(id).getAttribute('aria-pressed')),
      zoom:v('map-zoom'),angle:v('map-angle'),tilt:get('map-tilt')?.value??null,note:v('place-note'),
      chart:get('flight-world').style.transform,marker:get('place-marker')?.getAttribute('style')??null};
    })()`);
}
async function key(d,key,code,num){
  const p={key,code,windowsVirtualKeyCode:num,nativeVirtualKeyCode:num};
  await d.send('Input.dispatchKeyEvent',{type:'rawKeyDown',...p});
  if(key==='Enter')await d.send('Input.dispatchKeyEvent',{type:'char',...p,text:'\r',unmodifiedText:'\r'});
  await d.send('Input.dispatchKeyEvent',{type:'keyUp',...p});
}
async function tap(d,selector){
  const query=JSON.stringify(selector);
  await ev(d,`(()=>{const el=document.querySelector(${query});el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
    window.__blueTouch=[];
    for(const name of ['pointerdown','pointerup','click'])document.addEventListener(name,e=>{
      window.__blueTouch.push({type:e.type,id:e.target?.id,tag:e.target?.tagName,x:e.clientX,y:e.clientY,trusted:e.isTrusted});
    },{capture:true,once:true,passive:true});return true})()`);
  // On Windows the renderer can hit the new position before the compositor has scrolled.
  // Let the visual scroll settle before measuring the trusted tap position.
  if(process.platform==='win32')await delay(350);
  // Sample the browser's hit target, then send real touch input immediately.
  // Avoid requiring a second animation frame in headless CI when no frame is scheduled.
  // The trusted click receipt below still proves the actual touch hit this opener.
  let last;
  const point=await until(async()=>{
    last=await ev(d,`(()=>{const el=document.querySelector(${query}),r=el.getBoundingClientRect(),v=visualViewport;
      const x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);
      return {x,y,hit:hit?.id||hit?.tagName,ready:!el.hidden&&r.width>0&&r.height>0&&el.contains(hit),scale:v.scale}})()`);
    return last.ready&&last;
  },'The native tap center did not hit its target after scrolling',12000).catch(e=>{throw new Error(e.message+': '+JSON.stringify(last),{cause:e})});
  const {x,y}=point;
  await d.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await d.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  return point;
}
async function iframeState(d, lang) {
  // A stale child can consume one full CDP call. Reacquire contexts on subsequent polls.
  const probe={polls:0,attempts:0,errors:0};
  return until(async()=>{
    probe.polls++;
    const {frameTree}=await d.send('Page.getFrameTree');
    const children=frameTree.childFrames||[];
    // Opaque srcdoc runs out of process on some Chromium builds; fall back
    // to default contexts from auto-attached iframe targets, not the top page.
    const contexts=new Set(children.filter(f=>f.frame.url==='about:srcdoc').map(f=>d.c.contexts.get(f.frame.id)));
    for(const c of d.c.contexts.values())if(d.c.sessions.has(c.session))contexts.add(c);
    probe.children=children.length;
    probe.srcdoc=children.filter(f=>f.frame.url==='about:srcdoc').length;
    probe.attached=d.c.sessions.size;
    probe.defaults=d.c.contexts.size;
    probe.candidates=[...contexts].filter(Boolean).length;
    for(const context of contexts){
      if(!context)continue;
      probe.attempts++;
      const state=await ev(d,`(()=>{if(location.href!=='about:srcdoc')return {phase:'not srcdoc'};
        const c=document.getElementById('scene');
        // The sandbox can attach before its first resize. Avoid reading an empty backing store.
        if(document.readyState!=='complete'||!c||!c.width||!c.height||(c.width===300&&c.height===150))
          return {phase:'waiting for layout',ready:document.readyState,size:[c?.width,c?.height]};
        const ctx=c.getContext('2d');
        if(!ctx)return {phase:c?'no 2D context':'no canvas',ready:document.readyState};
        const roof=new Set(['98,150,158','132,176,179','92,136,144','148,188,189']), seen=new Set();
        const data=ctx.getImageData(0,0,c.width,c.height).data;
        for(let i=0;i<data.length;i+=20){const color=[data[i],data[i+1],data[i+2]].join(',');if(roof.has(color))seen.add(color);if(seen.size===4)break}
        return {diagnostic:{phase:'sampled',lang:document.documentElement.lang,ready:document.readyState,
          visibility:document.visibilityState,size:[c.width,c.height],seen:[...seen]},
          lang:document.documentElement.lang,title:document.getElementById('title').textContent,
          scope:document.getElementById('scope').textContent,controls:[...document.querySelectorAll('button[data-act]')].map(n=>n.getAttribute('aria-label')),
          ids:[...document.querySelectorAll('#evidence tbody tr, #evidence tr')].map(x=>x.cells[0]?.textContent),colors:seen.size,
          active:document.activeElement?.id,focusSelect:document.getElementById('language')?.getAttribute('id')};
          })()`,context).catch(error=>{
            probe.errors++;probe.lastError=error.message.split('\n')[0].slice(0,180);return null;
          });
      if(state?.diagnostic)probe.sample=state.diagnostic;
      else if(state?.phase)probe.pending=state;
      if(state?.lang===lang&&state.colors===4)return {context,state};
    }
    return false;
  },'Sandboxed iframe did not paint all four roof envelopes in '+lang,process.env.CI==='true'?65000:45000).catch(error=>{
    throw new Error(error.message+' | iframe probe '+JSON.stringify(probe),{cause:error});
  });
}
async function switchPlace(d,key){
  assert.equal(await ev(d,`(()=>{const m=document.getElementById('place-select'),value=${JSON.stringify(key)};
    if(![...m.options].some(x=>x.value===value))return false;
    m.value=value;m.dispatchEvent(new Event('change',{bubbles:true}));return true})()`),true,'Missing existing Finder option '+key);
  await until(()=>ev(d,`document.getElementById('scene')?.dataset.northPlace===${JSON.stringify(key)}`),'Finder did not switch to '+key,18000);
}
async function assertInPlace(d,mode,time=18000){
  await until(()=>ev(d,`(document.getElementById('scene')?.dataset.orbit===${JSON.stringify(mode==='3d'?'true':'false')})&&
    document.getElementById(${JSON.stringify('view-'+mode)})?.getAttribute('aria-pressed')==='true'`),'Expected existing '+mode+' map',time);
}
async function panel(d,lang,mobile){
  const [opener,name,close,title]=settings(lang);
  const modal='#blue-house-site-dialog',launch='#blue-house-site-open';
  await stable(d);const p0=await snapshot(d),h0=await browserHistory(d);
  assert.ok(/^matrix|^(translate|none)/.test(p0.chart)||p0.chart.includes('scale('),'Missing the actual 2D chart transform in the state comparison');
  assert.equal(await ev(d,`document.querySelector('${modal}').open`),false);
  assert.equal(await ev(d,`document.querySelector('${modal} iframe')===null`),true,'iframe must be opt-in');
  assert.equal(await ev(d,`document.querySelector('${launch}').textContent`),opener);
  // Absolutely positioned inline SVG computes to block. Check its actual visible surveyed shapes.
  const survey=await ev(d,`(()=>{const q=document.getElementById('blue-house-survey'),s=getComputedStyle(q),r=q.getBoundingClientRect();
    return s.display!=='none'&&s.visibility==='visible'&&r.width>0&&r.height>0&&q.querySelectorAll('path[data-oid]').length===4})()`);
  assert.equal(survey,true,'The existing 2D survey must still draw all four outlines');
  let point;
  if(mobile)point=await tap(d,launch);
  else{
    await ev(d,`document.querySelector('${launch}').focus()`);
    await key(d,'Enter','Enter',13);
  }
  try{await until(()=>ev(d,`document.querySelector('${modal}').open`),'Native opt-in failed')}
  catch(e){
    if(!mobile)throw e;
    const detail=await ev(d,'window.__blueTouch');
    throw new Error(e.message+' at '+JSON.stringify({point,events:detail}),{cause:e});
  }
  if(mobile){
    const events=await ev(d,'window.__blueTouch');
    assert.ok(events.some(e=>e.type==='click'&&e.id==='blue-house-site-open'&&e.trusted),'Expected a real browser click on the intended opener');
  }
  const active=await ev(d,`(()=>{const m=document.querySelector('${modal}'),a=document.activeElement,r=m.getBoundingClientRect();
    return {focus:a?.textContent,name:document.getElementById(m.getAttribute('aria-labelledby')).textContent,
      relation:!!document.getElementById(m.getAttribute('aria-describedby')),displayed:m.matches(':modal'),
      fit:r.x>=-.5&&r.right<=innerWidth+.5&&r.y>=-.5&&r.bottom<=innerHeight+.5,
      noScroll:document.documentElement.scrollWidth<=innerWidth+1}})()`);
  assert.equal(active.focus,close,'Focus should start on the dialog close control');
  assert.equal(active.name,name);assert.ok(active.displayed&&active.fit&&active.noScroll&&active.relation,JSON.stringify(active));
  const child=await iframeState(d,lang);
  assert.equal(child.state.title,title);
  assert.ok(child.state.scope.length>35&&child.state.controls.length===7&&child.state.controls.every(x=>x?.length>1));
  assert.deepEqual(child.state.ids,['180391','180386','144712','144933']);
  assert.equal(await ev(d,`document.querySelector('${modal} iframe').title`),name);
  assert.equal(await ev(d,`document.querySelector('${modal} iframe').sandbox.contains('allow-same-origin')`),false);
  assert.deepEqual(await snapshot(d),p0,'Opening the panel changed regional map state');
  assert.deepEqual(await browserHistory(d),h0,'Opening the panel added a history entry');
  // Native focus can reach the sandbox in a later browser task (including
  // across a renderer boundary). Observe each actual Tab before issuing another.
  const trace=[];let gotChildFocus=false;
  for(let attempt=0;attempt<3;attempt++){
    await key(d,'Tab','Tab',9);
    const deadline=Date.now()+1400;let last;
    do {
      const outer=await ev(d,`(()=>{const e=document.activeElement;return {tag:e?.tagName,id:e?.id,inFrame:e===document.querySelector('${modal} iframe'),hasFocus:document.hasFocus()}})()`);
      const inner=await ev(d,`(()=>{const e=document.activeElement;return {tag:e?.tagName,id:e?.id,hasFocus:document.hasFocus()}})()`,child.context).catch(e=>({error:e.message}));
      last={outer,inner};
      if(outer.inFrame&&inner.hasFocus&&(inner.id==='language'||inner.id==='scene')){gotChildFocus=true;break}
      await delay(40);
    }while(Date.now()<deadline);
    trace.push(last);
    if(gotChildFocus)break;
  }
  assert.ok(gotChildFocus,'Tab did not put native keyboard focus into the sandboxed model: '+JSON.stringify(trace));
  await key(d,'Escape','Escape',27);
  await until(()=>ev(d,`!document.querySelector('${modal}').open&&!document.querySelector('${modal} iframe')&&document.activeElement.id==='blue-house-site-open'`),
    'Escape inside the model did not dismiss/remove it and restore focus');
  await stable(d);
  assert.deepEqual(await snapshot(d),p0,'Closing the panel changed regional map state');
  assert.deepEqual(await browserHistory(d),h0,'Closing the panel changed browser history');
}
async function navigate(d,url) {
  const r=await d.send('Page.navigate',{url});assert.ok(!r.errorText,r.errorText);
}
function dimensions(d,width){
  const mobile=width<=700,height=width===320?700:mobile?844:900;
  return Promise.all([d.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:mobile?2:1,mobile}),
    d.send('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:1})]);
}
async function oneHosted(d,origin,width,lang,preference,entry='explore.html'){
  const init=await d.send('Page.addScriptToEvaluateOnNewDocument',{source:`if(window===top&&location.protocol==='http:'){
    try{localStorage.setItem(${JSON.stringify(PROOF_KEY)},${JSON.stringify(preference)})}catch{}}`});
  try{
    await dimensions(d,width);
    await locatePlace(d,candidateUrl(origin,lang,PLACE,entry),lang,entry==='explore.html');
    const current=await snapshot(d);assert.equal(current.pref,preference);
    if(entry==='index.html'&&width<=700){
      const safe=await ev(d,`(()=>{const o=document.getElementById('blue-house-site-open'),r=o.getBoundingClientRect();
        const near=[...document.querySelectorAll('#scene,#blue-house-survey path,.map-controls,.chart-ruler,#place-marker span,#drone-status')];
        const blockers=near.filter(el=>{const e=el.getBoundingClientRect();
          return e.width>0&&e.height>0&&Math.min(r.right,e.right)-Math.max(r.left,e.left)>.5&&Math.min(r.bottom,e.bottom)-Math.max(r.top,e.top)>.5}).map(el=>el.id||el.classList.value||el.tagName);
        return {detail:document.documentElement.dataset.detail,pos:getComputedStyle(o).position,target:r.height>=43.5,chartSize:document.getElementById('scene').clientHeight>=120,contained:r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,blockers}})()`);
      assert.deepEqual(safe,{detail:'simple',pos:'absolute',target:true,chartSize:true,contained:true,blockers:[]},'Simple phone control must stay clear of the surveyed buildings and existing chart controls');
    }
    await panel(d,lang,width<=700);
    const nonBlue='outdoor-victoria-park';
    await switchPlace(d,nonBlue);
    await until(()=>ev(d,`!document.getElementById('blue-house-site-dialog').open&&document.getElementById('blue-house-site-open').hidden&&
      !document.querySelector('#blue-house-site-dialog iframe')&&getComputedStyle(document.querySelector('#blue-house-survey')).display==='none'`),'Non-Blue-House place leaked the site model');
    await assertInPlace(d,preference);
    assert.equal((await snapshot(d)).pref,preference,'Finder return changed the prior preference');
  }finally{await d.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:init.identifier})}
}
async function backFromOptIn(d,origin){
  await dimensions(d,1180);
  const prior=candidateUrl(origin,'en','outdoor-victoria-park');
  await navigate(d,prior);
  await until(()=>ev(d,`location.href===${JSON.stringify(prior)}&&document.getElementById('scene')?.dataset.northPlace==='outdoor-victoria-park'`),'Previous place not ready');
  const older=await browserHistory(d);
  assert.ok(older.entries[older.currentIndex]?.[0]);
  await locatePlace(d,candidateUrl(origin,'en'),'en');
  const newHistory=await browserHistory(d);
  assert.equal(newHistory.currentIndex,older.currentIndex+1,'Expected one normal Browser navigation');
  await ev(d,`document.getElementById('blue-house-site-open').focus()`);await key(d,'Enter','Enter',13);
  await until(()=>ev(d,"document.getElementById('blue-house-site-dialog').open"),'Panel did not open for Back case');
  assert.deepEqual(await browserHistory(d),newHistory);
  await d.send('Page.navigateToHistoryEntry',{entryId:older.entries[older.currentIndex][0]});
  await until(()=>ev(d,`location.href===${JSON.stringify(prior)}&&document.getElementById('scene')?.dataset.northPlace==='outdoor-victoria-park'&&
    document.getElementById('blue-house-site-open')?.hidden===true&&!document.getElementById('blue-house-site-dialog')?.open`),'Native browser Back did not return to the original unchanged non-Blue-House entry');
}
async function runOffline(d,profile){
  await navigate(d,'about:blank');await until(()=>ev(d,"location.href==='about:blank'&&document.readyState==='complete'"),'Blank offline handoff not ready');
  await d.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  const stand=path.join(ROOT,'dist',STANDALONE);
  const classFile=path.join(profile,'Classroom Map offline.html');
  fs.writeFileSync(classFile,classroomMap(fs.readFileSync(path.join(ROOT,'dist',CLASSROOM))));
  const start=d.c.requests.length;
  for(const [file,lang,width] of [[stand,'en',1180],[classFile,'zh-HK',390]]){
    await dimensions(d,width);
    await locatePlace(d,privateFileUrl(file,lang),lang,false);
    await panel(d,lang,width<=700);
  }
  assert.deepEqual(d.c.requests.slice(start).filter(x=>/^https?:/i.test(x)),[],'Offline editions unexpectedly requested HTTP assets');
}
const SUMMIT='outdoor-tai-mo-shan-country-park',SUMMIT_ACT='#summit-terrain-open',SUMMIT_PANEL='#summit-terrain-dialog';
async function locateSummit(d,url,lang){
  await navigate(d,url);
  await until(()=>ev(d,`location.href===${JSON.stringify(url)}&&document.readyState==='complete'&&
    document.documentElement.lang===${JSON.stringify(lang)}&&document.querySelector('#scene')?.dataset.northPlace===${JSON.stringify(SUMMIT)}&&
    !!document.querySelector('${SUMMIT_ACT}:not([hidden])')`),'Summit route did not settle: '+url,32000);
}
async function locateSummitInMode(d,url,lang,mode,waitForDisplay=true){
  const init=await d.send('Page.addScriptToEvaluateOnNewDocument',{source:
    `if(window===top&&location.href===${JSON.stringify(url)}){
      localStorage.setItem(${JSON.stringify(PROOF_KEY)},${JSON.stringify(mode)});
    }`});
  try{
    await locateSummit(d,url,lang);
    assert.equal((await snapshot(d)).pref,mode,'Expected the saved host display for this journey');
    if(waitForDisplay)await assertInPlace(d,mode,35000);
  }finally{await d.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:init.identifier})}
}
function heldTerrain(){
  let holding=true,requested=false,unblock;
  const release=new Promise(resolve=>{unblock=resolve});
  return {
    beforeSend:async u=>{
      if(holding&&u.pathname==='/dist/terrain-data.json'){
        requested=true;await release;
      }
    },
    requested:()=>requested,
    release:()=>{holding=false;unblock()}
  };
}
async function stockSummitStartup(d,origin,gate,t){
  // Control: reproduce delayed stock 3D startup without ever opening the
  // summit dialog. Saved 3D removes device-memory heuristics from this test.
  await dimensions(d,320);
  const url=new URL(candidateUrl(origin,'en',SUMMIT,'index.html'));
  url.searchParams.set('test-journey','stock-startup');
  const unopened=()=>ev(d,"!document.querySelector('#summit-terrain-dialog')?.open&&!document.querySelector('#summit-terrain-dialog iframe')");
  try{
    await locateSummitInMode(d,url.href,'en','3d',false);
    await until(()=>gate.requested(),'Stock view did not request its terrain');
    const early=await snapshot(d);
    assert.notEqual(early.orbit,'true','Host orbit unexpectedly started before its terrain arrived');
    assert.deepEqual(early.view,['true','false','false']);
    assert.equal(await unopened(),true);
    gate.release();
    await assertInPlace(d,'3d',35000);
    const settled=await snapshot(d);
    assert.equal(settled.orbit,'true');
    assert.equal(settled.chart,'none');
    assert.notEqual(settled.chart,early.chart,'The pre-load chart was not replaced by stock 3D');
    for(const key of ['url','length','hist','pref','place','select'])assert.deepEqual(settled[key],early[key]);
    assert.equal(await unopened(),true,'Stock startup opened the opt-in dialog');
    t.diagnostic('320px no-modal control: stock view changed from chart to 3D after terrain arrived');
  }finally{gate.release()}
}
async function summitState(d,lang,layer='survey',different=null){
  let witness=[];
  return until(async()=>{
    const {frameTree}=await d.send('Page.getFrameTree'),contexts=new Set((frameTree.childFrames||[])
      .filter(f=>f.frame.url==='about:srcdoc').map(f=>d.c.contexts.get(f.frame.id)));
    for(const c of d.c.contexts.values())if(d.c.sessions.has(c.session))contexts.add(c);
    witness=[];
    for(const context of contexts){
      if(!context)continue;
      let s;
      try{s=await ev(d,`(()=>{if(location.href!=='about:srcdoc')return null;
        const c=document.querySelector('#terrain'),ctx=c?.getContext('2d');
        if(!ctx||!c.width||!c.height)return null;
        const {width:w,height:h}=c,pixels=ctx.getImageData(0,0,w,h).data;
        let signature=0,terrain=0;
        // Sky is a vertical gradient, so compare each sampled pixel with an
        // untouched edge in the same row instead of assuming a terrain hue.
        for(let y=1;y<h-1;y+=5){
          const edge=y*w*4;
          for(let x=3;x<w-2;x+=5){
            const i=(y*w+x)*4;
            if(pixels[i+3]===255&&Math.abs(pixels[i]-pixels[edge])+
              Math.abs(pixels[i+1]-pixels[edge+1])+Math.abs(pixels[i+2]-pixels[edge+2])>65)terrain++;
            signature=(Math.imul(signature,31)+(pixels[i]<<16)+(pixels[i+1]<<8)+pixels[i+2])|0;
          }
        }
        const status=document.getElementById('status').textContent;
        const camera=status.split(' · ').slice(-2).join(' · ');
        const layer=document.querySelector('button[data-action][aria-pressed="true"]')?.dataset.action;
        return {lang:document.documentElement.lang,terrain,signature,camera,layer,width:innerWidth,
          scroll:document.documentElement.scrollWidth,active:document.activeElement?.dataset.action??null,
          duplicateHidden:getComputedStyle(document.querySelector('button[data-action="old"]').parentElement).display==='none',
          flag:document.querySelector('[data-copy="pilot"]')?.textContent};
      })()`,context);}catch(e){witness.push(String(e.message).slice(0,360));continue;}
      if(s)witness.push(s);
      if(s?.lang===lang&&s.layer===layer&&s.terrain>100&&
        (different===null||s.signature!==different)) return {context,s};
    }
    await delay(100);
    return null;
  },'Summit canvas or native activation did not reach '+layer+' in '+lang,17000).catch(e=>{
    throw new Error(e.message+'; render witnesses '+JSON.stringify(witness),{cause:e});
  });
}
async function summitBridgeReady(d){
  await until(()=>ev(d,`document.querySelector('${SUMMIT_PANEL} #summit-terrain-layers:not([hidden])')&&
    document.querySelector('#summit-layer-survey')?.getAttribute('aria-pressed')==='true'`),'The top-level measured/old buttons did not become ready',14000);
}
async function nativeSummitLayer(d,mobile){
  const old='#summit-layer-old';
  if(mobile){
    const pt=await tap(d,old);
    assert.equal(pt.hit,'summit-layer-old');
    await until(()=>ev(d,`window.__blueTouch?.some(e=>e.type==='click'&&e.id==='summit-layer-old'&&e.trusted)`),
      'A real tap did not reach the top-level layer switch');
  }else{
    await ev(d,`document.querySelector('${old}').focus()`);
    await key(d,'Enter','Enter',13);
  }
  await until(()=>ev(d,`document.querySelector('${old}')?.getAttribute('aria-pressed')==='true'&&
    document.querySelector('#summit-layer-survey')?.getAttribute('aria-pressed')==='false'`),
    'The sandbox did not acknowledge switching the terrain layer');
}
async function summitPanel(d,lang,mobile,mode){
  await assertInPlace(d,mode,35000);
  const p0=await snapshot(d),h0=await browserHistory(d);
  assert.deepEqual(await snapshot(d),p0,'Host display was not stable before opening the comparison');
  assert.equal(await ev(d,"!document.querySelector('#summit-terrain-dialog')?.open&&!document.querySelector('#summit-terrain-dialog iframe')"),true,'Summit iframe must stay opt-in');
  if(mobile){
    const pt=await tap(d,SUMMIT_ACT);
    assert.equal(pt.hit,'summit-terrain-open');
    await until(()=>ev(d,`document.querySelector('${SUMMIT_PANEL}')?.open&&window.__blueTouch?.some(
      e=>e.type==='click'&&e.id==='summit-terrain-open'&&e.trusted)`),'Trusted mobile touch did not open the summit view');
  }else{
    await ev(d,`document.querySelector('${SUMMIT_ACT}').focus()`);
    await key(d,'Enter','Enter',13);
  }
  await until(()=>ev(d,`document.querySelector('${SUMMIT_PANEL} iframe')?.getAttribute('sandbox')==='allow-scripts allow-popups'`),'Missing sandbox');
  // The child can paint before its trailing bridge script runs. The
  // top-level controls become visible only after the child hides its own
  // buttons and posts a ready event from the current sandboxed frame.
  await summitBridgeReady(d);
  const first=await summitState(d,lang);
  assert.equal(first.s.flag,{en:'Summit terrain comparison','zh-HK':'山頂地形比較','zh-CN':'山顶地形比较'}[lang]);
  assert.equal(first.s.duplicateHidden,true,'Hide the duplicate controls inside the bounded view');
  await nativeSummitLayer(d,mobile);
  const other=await summitState(d,lang,'old',first.s.signature);
  assert.equal(first.s.camera,other.s.camera,'Switching terrain moved the camera');
  assert.notEqual(first.s.signature,other.s.signature,'Switching terrain did not change rendered pixels');
  assert.ok(other.s.scroll<=other.s.width,'The viewer overflows sideways');
  assert.deepEqual(await snapshot(d),p0,'The comparison moved the parent map');
  assert.deepEqual(await browserHistory(d),h0,'The comparison changed browser history');
  await ev(d,`document.getElementById('summit-layer-old').focus({preventScroll:true})`);
  await until(()=>ev(d,`document.activeElement.id==='summit-layer-old'`),'Terrain switch did not receive keyboard focus');
  await key(d,'Escape','Escape',27);
  await until(()=>ev(d,`!document.querySelector('${SUMMIT_PANEL}').open&&
    !document.querySelector('${SUMMIT_PANEL} iframe')&&document.activeElement.id==='summit-terrain-open'`),'Escape did not dismiss and restore summit focus',14000);
  assert.deepEqual(await snapshot(d),p0,'Closing the comparison moved the parent map');
  assert.deepEqual(await browserHistory(d),h0,'Closing the comparison changed browser history');
}
async function summitHosted(d,origin,t){
  await dimensions(d,320);
  await locateSummitInMode(d,candidateUrl(origin,'en',SUMMIT,'index.html'),'en','2d');
  const box=await ev(d,`(()=>{const a=document.querySelector('${SUMMIT_ACT}').getBoundingClientRect(),
        m=document.querySelector('#map-stage').getBoundingClientRect();
    return {simple:document.documentElement.dataset.detail==='simple',near:a.top>=m.bottom,
      target:a.height>=43.5,inside:a.left>=0&&a.right<=innerWidth};})()`);
  assert.deepEqual(box,{simple:true,near:true,target:true,inside:true},'Compact map action overlaps chart or is too small');
  await summitPanel(d,'en',true,'2d');
  t.diagnostic('320px English Dispatch: trusted tap and fixed-camera terrain pixels on a stable 2D chart');
  await dimensions(d,390);
  await locateSummitInMode(d,candidateUrl(origin,'zh-HK',SUMMIT),'zh-HK','2d');
  await summitPanel(d,'zh-HK',true,'2d');
  t.diagnostic('390px Hong Kong Chinese Explorer: trusted tap and focus restoration on a stable 2D chart');
  await dimensions(d,1180);
  await locatePlace(d,candidateUrl(origin,'en',PLACE),'en');
  const prior=await browserHistory(d);
  await locateSummitInMode(d,candidateUrl(origin,'zh-CN',SUMMIT),'zh-CN','3d');
  await summitPanel(d,'zh-CN',false,'3d');
  t.diagnostic('Desktop mainland Chinese Explorer: real loaded 3D orbit, fixed-camera comparison and keyboard');
  await ev(d,`document.querySelector('${SUMMIT_ACT}').focus()`);await key(d,'Enter','Enter',13);
  await until(()=>ev(d,`document.querySelector('${SUMMIT_PANEL}').open`),'Summit did not reopen for Back case');
  await d.send('Page.navigateToHistoryEntry',{entryId:prior.entries[prior.currentIndex][0]});
  await until(()=>ev(d,`document.querySelector('#scene')?.dataset.northPlace==='blue-house-wan-chai'&&
    document.querySelector('${SUMMIT_ACT}')?.hidden===true&&!document.querySelector('${SUMMIT_PANEL} iframe')`),'Back did not restore the separate Blue House route',35000);
  t.diagnostic('Verified localized summit views from both hosted entry points with native touch and keyboard, and Back');
}
async function summitOffline(d,profile,t){
  await navigate(d,'about:blank');await until(()=>ev(d,"location.href==='about:blank'&&document.readyState==='complete'"),'Blank offline handoff not ready');
  await d.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  const start=d.c.requests.length;
  await dimensions(d,1180);
  const single=new URL(privateFileUrl(path.join(ROOT,'dist',STANDALONE),'en'));
  single.searchParams.set('place',SUMMIT);
  await locateSummit(d,single.href,'en');
  // The actual standalone starts in Dispatch Simple, where the
  // view buttons are intentionally hidden. Reveal them as a learner would.
  async function activate(id){
    const q=JSON.stringify(id);
    await until(()=>ev(d,`(()=>{const b=document.getElementById(${q});
      return b instanceof HTMLButtonElement&&!b.disabled&&b.getClientRects().length>0;
    })()`),'Offline button is not available: '+id);
    await ev(d,`document.getElementById(${q}).focus({preventScroll:true})`);
    await until(()=>ev(d,`document.activeElement?.id===${q}`),'Offline button did not receive keyboard focus: '+id);
    await key(d,'Enter','Enter',13);
  }
  if(await ev(d,"document.documentElement.dataset.detail==='simple'"))await activate('detail-expert');
  await until(()=>ev(d,"document.documentElement.dataset.detail==='expert'&&document.getElementById('detail-expert')?.getAttribute('aria-pressed')==='true'"),'The standalone did not reveal the Expert controls');
  await activate('view-2d');
  await summitPanel(d,'en',false,'2d');
  const bytes=fs.readFileSync(path.join(ROOT,'dist',CLASSROOM));
  checkedClassroom(bytes);
  assert.ok(!classroomMap(bytes).includes(Buffer.from('summit-terrain-open')),'Classroom must stay free of the summit comparison');
  assert.deepEqual(d.c.requests.slice(start).filter(x=>/^https?:/i.test(x)),[],'Offline summit view requested network assets');
  t.diagnostic('Verified summit standalone without HTTP; legacy classroom map stays unchanged and separately passes its Blue House check');
}

test('native Blue House Explorer, map and both offline editions preserve regional map, focus and history',{timeout:waitBudget(420000)},async t=>{
  const binary=chromePath();
  const probe=fs.readFileSync(path.join(ROOT,'dist/explore.html'),'utf8');
  assert.match(probe,/blue-house-inspector\.js\?v=[0-9a-f]{12}/,'Run on the separately built release candidate, not the public baseline');
  const server=localServer(),profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-blue-house-native-'));
  let d;
  try{
    await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve)});
    const origin='http://127.0.0.1:'+server.address().port;
    d=await openClient(binary,profile);
    async function verifyHosted(width,lang,pref,entry){
      try{await oneHosted(d,origin,width,lang,pref,entry)}
      catch(e){throw new Error(entry+' / '+width+'px / '+lang+' / saved '+pref+': '+e.message,{cause:e})}
      t.diagnostic('Verified '+entry+' / '+width+'px / '+lang+' / saved '+pref+' with native input');
    }
    // Keep a device profile stable while testing its real entry points.
    await verifyHosted(320,'en','2d','index.html');
    for(const width of [390,1180]){
      for(const lang of ['en','zh-HK','zh-CN'])for(const pref of ['2d','3d'])
        await verifyHosted(width,lang,pref,'explore.html');
      if(width===390)await verifyHosted(width,'zh-HK','3d','index.html');
      else await verifyHosted(width,'en','2d','index.html');
    }
    await backFromOptIn(d,origin);
    t.diagnostic('Verified native browser Back does not add an inspector history entry');
    await runOffline(d,profile);
    t.diagnostic('Verified both built offline editions without HTTP requests');
  }catch(e){if(d)e.message+='\nBrowser log:\n'+d.log();throw e}
  finally {
    await closeClient(d);
    server.close();
    try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100})}catch{}
  }
});

test('native summit comparison works on the hosted map and exact offline standalone',{timeout:waitBudget(300000)},async t=>{
  const gate=heldTerrain(),binary=chromePath(),server=localServer(gate.beforeSend),profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-summit-native-'));
  let d;
  try{
    await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve)});
    const origin='http://127.0.0.1:'+server.address().port;
    d=await openClient(binary,profile);
    await stockSummitStartup(d,origin,gate,t);
    await summitHosted(d,origin,t);
    await summitOffline(d,profile,t);
  }catch(e){if(d)e.message+='\nBrowser log:\n'+d.log();throw e}
  finally{
    await closeClient(d);
    server.close();
    try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100})}catch{}
  }
});

const SOUTHORN='southorn-playground',SOUTHORN_ACT='#southorn-terrain-open',SOUTHORN_PANEL='#southorn-terrain-dialog';
const SOUTHORN_COPY={
  en:['Southorn Playground','2020 LiDAR ground','Previous map ground','Sources and stand elevations'],
  'zh-HK':['修頓遊樂場','2020 年激光雷達地形','原有地圖地形','資料來源與看台高程'],
  'zh-CN':['修顿游乐场','2020 年激光雷达地形','原有地图地形','数据来源与看台高程']
};
async function locateSouthorn(d,url,lang,mode){
  await navigate(d,url);
  await until(()=>ev(d,`document.readyState==='complete'&&location.href===${JSON.stringify(url)}&&
    document.documentElement.lang===${JSON.stringify(lang)}&&document.querySelector('#scene')?.dataset.northPlace===${JSON.stringify(SOUTHORN)}&&
    document.querySelector('${SOUTHORN_ACT}')?.getClientRects().length>0`),'Southorn link or optional action did not load',35000);
  if(mode)await assertInPlace(d,mode,35000);
}
async function southornPixels(d,lang,layer){
  const witness=[];
  return until(async()=>{
    const {frameTree}=await d.send('Page.getFrameTree');
    const contexts=new Set((frameTree.childFrames||[]).filter(f=>f.frame.url==='about:srcdoc').map(f=>d.c.contexts.get(f.frame.id)));
    for(const c of d.c.contexts.values())if(d.c.sessions.has(c.session))contexts.add(c);
    witness.length=0;
    for(const context of contexts){
      if(!context)continue;
      try{
        const s=await ev(d,`(()=>{
          const c=document.getElementById('southorn-canvas');
          if(location.href!=='about:srcdoc'||!c||c.dataset.layer!==${JSON.stringify(layer)}||!c.width||!c.height)return null;
          const ctx=c.getContext('2d');if(!ctx)return null;
          const w=c.width,h=c.height,a=ctx.getImageData(0,0,w,h).data;
          let roofMask=0,roofPixels=0,groundPixels=0,full=2166136261;
          for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
            const i=(y*w+x)*4,r=a[i],g=a[i+1],b=a[i+2];
            if(r===103&&g===124&&b===120){
              roofPixels++;roofMask=(Math.imul(roofMask,31)+i)|0;
            }
            if(r!==224||g!==232||b!==223)groundPixels++;
            full=Math.imul(full^((r<<16)|(g<<8)|b),16777619);
          }
          return {lang:document.documentElement.lang,w,h,roofPixels,roofMask,groundPixels,full,ok:a.length===w*h*4,
            description:c.getAttribute('aria-label'),fits:document.documentElement.scrollWidth<=innerWidth};
        })()`,context);
        if(s){witness.push(s);if(s.lang===lang&&s.roofPixels>80&&s.groundPixels>400&&s.ok)return s;}
      }catch(e){witness.push(String(e.message).slice(0,220));}
    }
    return null;
  },'Southorn canvas did not draw the expected '+layer+' surface in '+lang,15000).catch(e=>{
    throw new Error(e.message+': '+JSON.stringify(witness),{cause:e});
  });
}
async function southornInput(d,selector,mobile){
  if(mobile){
    const p=await tap(d,selector);assert.equal(p.hit,selector.slice(1));
    await until(()=>ev(d,`window.__blueTouch?.some(e=>e.type==='click'&&e.trusted&&e.id===${JSON.stringify(selector.slice(1))})`),
      'Native touch did not reach '+selector,10000);
  }else{
    await ev(d,`document.querySelector(${JSON.stringify(selector)}).focus({preventScroll:true})`);
    await key(d,'Enter','Enter',13);
  }
}
async function observeSouthornOpen(d){
  await ev(d,`(()=>{
    // Observe only this fixture's bridge traffic, without sending a message,
    // requesting a WebGL context, or changing the native input under test.
    const messages=[];
    window.__southornTestMessages=messages;
    const watch=e=>{
      const frame=document.getElementById('southorn-terrain-frame');
      if(!frame||e.source!==frame.contentWindow||typeof e.data!=='string'||!e.data.startsWith('southorn-'))return;
      if(messages.length<12)messages.push([e.data,e.origin]);
    };
    window.addEventListener('message',watch);
    window.__southornStopWatch=()=>window.removeEventListener('message',watch);
  })()`);
}
async function southornReadiness(d){
  const main=await ev(d,`(()=>{
    const get=id=>document.getElementById(id),dlg=get('southorn-terrain-dialog'),frame=get('southorn-terrain-frame');
    const size=e=>e?[e.clientWidth,e.clientHeight]:null;
    return {place:get('scene')?.dataset.northPlace,orbit:get('scene')?.dataset.orbit,
      noteHidden:get('place-note')?.hidden,openerHidden:get('southorn-terrain-open')?.hidden,
      focused:document.activeElement?.id,viewport:[innerWidth,innerHeight,visualViewport.scale],
      open:dlg?.open,dialogSize:size(dlg),frameSize:size(frame),sandbox:frame?.getAttribute('sandbox'),
      errorVisible:get('southorn-terrain-error')?.hidden===false,controlsHidden:get('southorn-terrain-controls')?.hidden,
      messages:window.__southornTestMessages??[],touch:window.__blueTouch??[]};
  })()`);
  const tree=await d.send('Page.getFrameTree');
  const inspect=new Set([
    ...(tree.frameTree.childFrames||[]).filter(f=>f.frame.url==='about:srcdoc').map(f=>d.c.contexts.get(f.frame.id)),
    ...[...d.c.contexts.values()].filter(c=>d.c.sessions.has(c.session))
  ]);
  const child=[];
  for(const context of inspect){
    if(!context)continue;
    try{
      const f=await ev(d,`(()=>{
        if(location.href!=='about:srcdoc')return null;
        const c=document.getElementById('southorn-canvas');
        return {state:document.readyState,lang:document.documentElement.lang,
          canvas:c&&[c.clientWidth,c.clientHeight,c.width,c.height,c.dataset.layer??null],
          described:c?.hasAttribute('aria-label')??null};
      })()`,context);
      if(f)child.push(f);
    }catch(e){child.push(String(e.message).slice(0,200));}
  }
  return {main,child};
}
async function southornPanel(d,lang,mobile,mode){
  await assertInPlace(d,mode,35000);
  const initial=await snapshot(d),history=await browserHistory(d);
  assert.deepEqual(await snapshot(d),initial);
  assert.equal(await ev(d,`!document.querySelector('${SOUTHORN_PANEL}').open&&!document.querySelector('${SOUTHORN_PANEL} iframe')`),true);
  await observeSouthornOpen(d);
  try{
    await southornInput(d,SOUTHORN_ACT,mobile);
    await until(()=>ev(d,`!!document.querySelector('${SOUTHORN_PANEL}[open] #southorn-terrain-controls:not([hidden])')`),
      // One busy DevTools evaluation can take up to 15 seconds. Leave
      // enough time to observe a real asynchronous acknowledgement after it.
      'Southorn sandbox did not signal a completed draw',40000);
  }catch(cause){
    const evidence=await southornReadiness(d).catch(e=>({error:String(e.message)}));
    throw new Error(cause.message+'; '+JSON.stringify(evidence),{cause});
  }finally{
    await ev(d,'window.__southornStopWatch?.()');
  }
  const expected=SOUTHORN_COPY[lang];
  const panel=await ev(d,`(()=>{
    const q=s=>document.querySelector(s),wrapper=q('${SOUTHORN_PANEL}');
    return {labels:['#southorn-terrain-title','#southorn-layer-lidar','#southorn-layer-old','#southorn-terrain-dialog summary'].map(s=>q(s).textContent),
     sandbox:q('#southorn-terrain-frame').getAttribute('sandbox'),error:q('#southorn-terrain-error').hidden,
     frameCount:wrapper.querySelectorAll('iframe').length,rows:[...wrapper.querySelectorAll('tbody tr')].map(r=>[...r.cells].map(c=>c.textContent)),
     fits:wrapper.scrollWidth<=wrapper.clientWidth,targets:['#southorn-layer-lidar','#southorn-layer-old'].every(s=>q(s).getBoundingClientRect().height>=43.5)};
  })()`);
  assert.deepEqual(panel,{labels:expected,sandbox:'allow-scripts',error:true,frameCount:1,rows:[
    ['179061','3.7','11.5'],['180347','3.8','11.5'],['181182','3.9','11.6'],['243230','3.8','11.4']
  ],fits:true,targets:true});
  const measured=await southornPixels(d,lang,'lidar');assert.ok(measured.fits&&measured.description.includes(expected[0]));
  await southornInput(d,'#southorn-layer-old',mobile);
  await until(()=>ev(d,`document.querySelector('#southorn-layer-old').getAttribute('aria-pressed')==='true'&&
    document.querySelector('#southorn-layer-lidar').getAttribute('aria-pressed')==='false'`),'Sandbox did not confirm the previous ground layer');
  const previous=await southornPixels(d,lang,'old');
  assert.notEqual(previous.full,measured.full,'The toggle label changed, but the actual rendered surface did not');
  assert.deepEqual([previous.w,previous.h,previous.roofPixels,previous.roofMask],
    [measured.w,measured.h,measured.roofPixels,measured.roofMask],'Ground comparison moved the co-registered stand roofs');
  await southornInput(d,'#southorn-layer-lidar',mobile);
  await until(()=>ev(d,`document.querySelector('#southorn-layer-lidar').getAttribute('aria-pressed')==='true'`),'Sandbox did not confirm the measured layer');
  assert.deepEqual(await southornPixels(d,lang,'lidar'),measured,'Returning to LiDAR must redraw the same picture');
  assert.deepEqual(await snapshot(d),initial);assert.deepEqual(await browserHistory(d),history);
  await ev(d,`document.querySelector('#southorn-layer-lidar').focus({preventScroll:true})`);
  await key(d,'Escape','Escape',27);
  await until(()=>ev(d,`!document.querySelector('${SOUTHORN_PANEL}').open&&
    !document.querySelector('${SOUTHORN_PANEL} iframe')&&document.activeElement.id==='southorn-terrain-open'`),'Closing did not remove the sandbox and restore focus');
  assert.deepEqual(await snapshot(d),initial);assert.deepEqual(await browserHistory(d),history);
}

test('native Southorn ground comparison preserves the surrounding map and works offline',{timeout:waitBudget(300000)},async t=>{
  const binary=chromePath(),server=localServer(),profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-southorn-native-'));
  let d;
  try{
    await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve)});
    const origin='http://127.0.0.1:'+server.address().port;
    d=await openClient(binary,profile);
    for(const [width,lang,mode,entry] of [
      [320,'en','2d','index.html'],[390,'zh-HK','2d','explore.html'],[1180,'zh-CN','3d','explore.html']
    ]){
      await dimensions(d,width);
      const init=await d.send('Page.addScriptToEvaluateOnNewDocument',{source:`if(window===top&&location.protocol==='http:'){
          try{localStorage.setItem(${JSON.stringify(PROOF_KEY)},${JSON.stringify(mode)})}catch{}}`});
      try{
        await locateSouthorn(d,candidateUrl(origin,lang,SOUTHORN,entry),lang,mode);
        if(width===320){
          const fits=await ev(d,`(()=>{const el=document.querySelector('${SOUTHORN_ACT}'),o=el.getBoundingClientRect(),
            m=document.querySelector('#map-stage').getBoundingClientRect();
            return document.documentElement.dataset.detail==='simple'&&o.top>=m.bottom&&o.height>=43.5&&o.left>=0&&o.right<=innerWidth;})()`);
          assert.equal(fits,true,'The compact Southorn action must not cover the ordinary map');
        }
        await southornPanel(d,lang,width<=700,mode);
        await switchPlace(d,'wan-chai-sports-ground');
        await until(()=>ev(d,`document.querySelector('${SOUTHORN_ACT}')?.hidden&&!document.querySelector('${SOUTHORN_PANEL} iframe')`),'The venue model leaked into the neighboring sports ground');
        t.diagnostic(width+'px '+lang+': co-registered stand pixels, changed ground pixels, trusted input and ordinary map state');
      }catch(cause){throw new Error(entry+' / '+width+'px / '+lang+' / '+mode+': '+cause.message,{cause});
      }finally{await d.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:init.identifier})}
    }
    await navigate(d,'about:blank');
    await d.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    const start=d.c.requests.length;
    const file=new URL(privateFileUrl(path.join(ROOT,'dist',STANDALONE),'en'));file.searchParams.set('place',SOUTHORN);
    await locateSouthorn(d,file.href,'en');
    if(await ev(d,"document.documentElement.dataset.detail==='simple'"))await southornInput(d,'#detail-expert',false);
    await until(()=>ev(d,"document.documentElement.dataset.detail==='expert'&&document.querySelector('#view-2d')?.getClientRects().length"),'Offline view controls did not open');
    await southornInput(d,'#view-2d',false);
    await southornPanel(d,'en',false,'2d');
    assert.deepEqual(d.c.requests.slice(start).filter(x=>/^https?:/i.test(x)),[],'Offline Southorn tried to request network assets');
    t.diagnostic('Standalone offline opens and switches surfaces with the network disabled');
    const bytes=fs.readFileSync(path.join(ROOT,'dist',CLASSROOM));
    checkedClassroom(bytes);
    assert.ok(!classroomMap(bytes).includes(Buffer.from('southorn-terrain-dialog')),'Classroom must stay free of the Southorn comparison');
  }catch(e){if(d)e.message+='\nBrowser log:\n'+d.log();throw e}
  finally{
    await closeClient(d);
    server.close();try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100})}catch{}
  }
});

test('Mountain Rescue release opens on desktop, touch and disconnected classroom files',{timeout:waitBudget(420000)},async t=>{
  const verify=require('./browser/rescue-release.cjs');
  const binary=chromePath(), server=localServer();
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-rescue-'));
  let d;
  try {
    await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve)});
    d=await openClient(binary,profile);
    await verify(t,d,'http://127.0.0.1:'+server.address().port,profile,{
      ROOT,CLASSROOM,STANDALONE,classroomMap,sha,until,ev,navigate,dimensions,tap
    });
  } catch(e) {
    if(d)e.message+='\nBrowser log:\n'+d.log();
    throw e;
  } finally {
    await closeClient(d);
    server.close();
    try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100})}catch{}
  }
});

test('native hillside bookmark rings stay visible with labels off without changing other chart locators',{timeout:waitBudget(280000)},async t=>{
  const places=['outdoor-tai-mo-shan-country-park','outdoor-lion-rock-country-park','outdoor-ma-on-shan-country-park'];
  const binary=chromePath(),server=localServer(),profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-hillside-native-'));
  let d;
  const state=()=>ev(d,`(()=>{const q=s=>document.querySelector(s),s=q('#scene'),m=q('#place-marker'),r=m.querySelector('i').getBoundingClientRect(),c=s.getBoundingClientRect();
    const rect=e=>{const r=e?.getBoundingClientRect();return r?[r.width,r.height]:[0,0]};
    return {width:innerWidth,doc:document.documentElement.scrollWidth,choice:q('#place-select').value,mode:s.dataset.orbit,labels:q('#map-labels').getAttribute('aria-pressed'),pin:[r.width,r.height],relativeX:r.x-c.x,relativeY:r.y-c.y,name:rect(m.querySelector('span')),coast:rect(q('[data-locator="hoi-ha-visitor-centre"]')),other:[...s.querySelectorAll('.north-symbol,.summit-symbol,.terrain-peak,.skyline-name')].filter(n=>n.getClientRects().length).length}})()`);
  async function enter(url,lang,w){
    await dimensions(d,w);await navigate(d,url);
    await until(()=>ev(d,`document.readyState==='complete'&&document.documentElement.lang===${JSON.stringify(lang)}&&document.documentElement.dataset.page==='explorer'&&document.querySelector('#scene')?.dataset.northPlace===${JSON.stringify(places[0])}`),'Direct park link did not settle',35000);
  }
  async function press(id,mobile){
    if(mobile)await tap(d,'#'+id);
    else {await ev(d,`document.getElementById(${JSON.stringify(id)}).focus({preventScroll:true})`);await key(d,'Enter','Enter',13)}
    await stable(d);
  }
  async function checkOff(id,w){
    const a=await state();assert.equal(a.choice,id);assert.equal(a.mode,'false');assert.equal(a.labels,'false');
    assert.ok(a.pin.every(x=>x>0&&x<=17),'Visible bounded hollow ring');assert.deepEqual(a.name,[0,0]);assert.equal(a.other,0);
    assert.ok(a.doc<=a.width+1,'The chart must not introduce horizontal scrolling at '+w);return a;
  }
  function urlFor(base,lang){const u=new URL(base);u.searchParams.set('explore','1');u.searchParams.set('lang',lang);u.searchParams.set('place',places[0]);u.hash='scene';return u.href}
  try{
    await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve)});
    d=await openClient(binary,profile);
    const origin='http://127.0.0.1:'+server.address().port;
    await d.send('Page.addScriptToEvaluateOnNewDocument',{source:"try{localStorage.setItem('harbour.map.display','2d')}catch{}"});
    for(const w of [390,1180])for(const lang of ['en','zh-HK','zh-CN']){
      await enter(urlFor(origin+'/dist/explore.html?classic=1',lang),lang,w);
      for(const [i,id] of places.entries()){
        if(i)await switchPlace(d,id);const before=await checkOff(id,w);
        if(i===1){
          await ev(d,"document.querySelector('#scene').focus({preventScroll:true})");await key(d,'ArrowRight','ArrowRight',39);await stable(d);
          const after=await checkOff(id,w);assert.ok(Math.abs(before.relativeX-after.relativeX)>1||Math.abs(before.relativeY-after.relativeY)>1,'Pin must follow map pan');
        }
        await press('map-labels',w===390);const on=await state();assert.equal(on.labels,'true');assert.ok(on.pin.every(n=>n>0)&&on.name.every(n=>n>0));
        await press('map-labels',w===390);await checkOff(id,w);
      }
      await switchPlace(d,'kowloon-union-church');const k=await checkOff('kowloon-union-church',w);assert.ok(k.pin.every(n=>Math.abs(n-5)<.5),'Keep urban church ring size');
      await switchPlace(d,'hoi-ha-visitor-centre');await until(async()=>(await state()).coast.every(n=>n>0),'Coastal custom locator missing');const h=await state();
      assert.deepEqual(h.pin,[0,0]);assert.deepEqual(h.name,[0,0]);assert.ok(h.coast.every(n=>n>0),'Coastal locator must not be covered by a generic point');
      await switchPlace(d,places[2]);await press('view-3d',w===390);await assertInPlace(d,'3d',40000);
      assert.deepEqual((await state()).pin,[0,0],'No new park ring in 3D');await press('view-2d',w===390);await assertInPlace(d,'2d');await checkOff(places[2],w);
      t.diagnostic('Three hillside bookmarks and urban/coastal controls: '+lang+' / '+w);
    }
    await navigate(d,'about:blank');await until(()=>ev(d,"location.href==='about:blank'&&document.readyState==='complete'"),'Offline handoff');
    await d.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    const start=d.c.requests.length,archive=fs.readFileSync(path.join(ROOT,'dist',CLASSROOM));
    for(const [i,file] of [path.join(ROOT,'dist',STANDALONE),...['Harbour-Dispatch-Split-Shift.html','Mountain-Rescue-Map.html'].map((name,i)=>{
      const p=path.join(profile,'park-map-'+i+'.html');fs.writeFileSync(p,classroomMap(archive,name));return p})].entries()){
      const lang=['en','zh-HK','zh-CN'][i];await enter(urlFor(pathToFileURL(file).href,lang),lang,390);
      for(const [j,id] of places.entries()){if(j)await switchPlace(d,id);await checkOff(id,390)}
    }
    assert.deepEqual(d.c.requests.slice(start).filter(x=>/^https?:/i.test(x)),[],'Offline maps tried to request HTTP resources');
  }finally{
    await closeClient(d);
    server.close();try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100})}catch{}
  }
});

test('Explorer honors the last toolbar choice while play.js is still loading',{timeout:waitBudget(150000)},async t=>{
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-toolbar-'));
  let d,release,gate,fail,waiting=false,terrain=0;
  const server=localServer(async u=>{
    if(u.pathname==='/dist/play.js'){waiting=true;await gate}
    if(u.pathname===fail)throw Error('Simulated unavailable resource');
    if(u.pathname==='/dist/terrain-data.json')terrain++;
  });
  try{
    await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve)});
    const origin='http://127.0.0.1:'+server.address().port;
    d=await openClient(chromePath(),profile);
    await d.send('Network.setCacheDisabled',{cacheDisabled:true});
    for(const [width,id,lang,saved,target,zoom] of [
      [390,'outdoor-repulse-bay','en','2d','3d','460%'],
      [1180,'southorn-playground','zh-HK','3d','2d','3100%'],
      [390,'southorn-playground','zh-CN','2d','2d','3100%']]){
      // Leave the previous WebGL page before changing device emulation.
      await navigate(d,'about:blank');
      await until(()=>ev(d,"location.href==='about:blank'&&document.readyState==='complete'"),'Toolbar fixture did not unload');
      await dimensions(d,width);
      terrain=0;waiting=false;gate=new Promise(resolve=>{release=resolve});
      const init=await d.send('Page.addScriptToEvaluateOnNewDocument',{source:
        `if(window===top)localStorage.setItem('harbour.map.display',${JSON.stringify(saved)})`});
      await navigate(d,candidateUrl(origin,lang,id));
      await until(async()=>waiting&&await ev(d,"document.readyState==='loading'&&!!document.querySelector('#map-view-note')&&!document.querySelector('#place-select')?.value"),'Missing pre-start window',20000);
      if(lang==='zh-CN')await tap(d,'#view-3d');
      if(width===390)await tap(d,'#view-'+target);
      else{
        await ev(d,"document.querySelector('#view-2d').focus()");
        await key(d,'Enter','Enter',13);
      }
      await until(()=>ev(d,`document.querySelector('#map-view-note').dataset.pendingView==='${target}'`),'Early input lost');
      assert.equal(await ev(d,"localStorage.getItem('harbour.map.display')"),saved);
      assert.equal(terrain,0);
      // The command falls through to the renderer main thread after the browser
      // drops its copy. Calling it once play.js has started races the software
      // renderer's first frames; under CI load that exceeds the 15s CDP budget
      // (Pages run 50300360424, commands 27 and 28). This document already ran
      // the init script, so remove it while the parser is still waiting.
      await d.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:init.identifier});
      release();
      await until(()=>ev(d,`document.readyState==='complete'&&document.querySelector('#place-select').value==='${id}'`),'Bookmark lost',40000);
      await assertInPlace(d,target,40000);
      assert.deepEqual(await ev(d,"[localStorage.getItem('harbour.map.display'),document.querySelector('#map-zoom').textContent,document.querySelector('#map-view-note').hasAttribute('data-pending-view')]"),[target,zoom,false]);
      assert.equal(terrain,target==='3d'?1:0);
      t.diagnostic(id+' / '+width+' / '+lang+' / '+target);
    }
    for(const resource of ['/dist/terrain-data.json','/dist/play.js']){
      fail=resource;waiting=false;gate=new Promise(resolve=>{release=resolve});
      const url=candidateUrl(origin,'en',resource.endsWith('.js')?'southorn-playground':'outdoor-repulse-bay');
      await navigate(d,url);
      await until(async()=>waiting&&await ev(d,"document.readyState==='loading'&&!!document.querySelector('#map-view-note')"),'Missing failure fixture',20000);
      await tap(d,'#view-3d');
      await until(()=>ev(d,"document.querySelector('#map-view-note').dataset.pendingView==='3d'"),'Missing 3D intent');
      assert.deepEqual(await ev(d,"['2d','3d','first'].map(id=>document.getElementById('view-'+id).getAttribute('aria-pressed'))"),['true','false','false']);
      release();
      const expected=resource.endsWith('.js')?'Map unavailable. Reload the page.':'2D map · terrain could not load';
      await until(()=>ev(d,`document.querySelector('#map-view-note').textContent===${JSON.stringify(expected)}`),'Failure did not settle',35000);
      assert.deepEqual(await ev(d,"[location.href,localStorage.getItem('harbour.map.display'),document.querySelector('#map-view-note').hasAttribute('data-pending-view'),document.querySelector('#view-3d').disabled]"),[url,'2d',false,resource.endsWith('.js')]);
    }
  }finally{
    release?.();await closeClient(d);
    server.close();try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100})}catch{}
  }
});

test('native Tai Tam Tuk memorial permalink, labels, keyboard selection and offline chart',{timeout:waitBudget(240000)},async t=>{
  const point='tai-tam-tuk-memorial-stone',park='outdoor-tai-tam-country-park';
  const names={en:'Tai Tam Tuk Reservoir Memorial Stone','zh-HK':'大潭篤水塘紀念碑','zh-CN':'大潭笃水塘纪念碑'};
  const notices={en:'not the nearby valve house','zh-HK':'並非附近的水掣房','zh-CN':'并非附近的阀门房'};
  const binary=chromePath(),server=localServer(),profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-tai-tam-memorial-'));
  let d;
  const state=()=>ev(d,`(()=>{const q=s=>document.querySelector(s),scene=q('#scene'),m=q('#place-marker'),i=m.querySelector('i'),label=m.querySelector('span');
    const rect=x=>{const b=x?.getBoundingClientRect();return b?[b.x,b.y,b.width,b.height]:[0,0,0,0]};
    const select=q('#place-select');
    return {place:scene.dataset.northPlace,mode:scene.dataset.orbit,labels:q('#map-labels').getAttribute('aria-pressed'),
      left:m.attributeStyleMap.get('left').value,top:m.attributeStyleMap.get('top').value,ring:rect(i),name:rect(label),nameText:select.selectedOptions[0]?.text,note:q('#place-note').textContent,
      view:rect(scene),viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,url:location.href,
      pref:(()=>{try{return localStorage.getItem('harbour.map.display')}catch{return null}})()};})()`);
  async function open(url,lang,w){
    await dimensions(d,w);await navigate(d,url);
    await until(()=>ev(d,`document.readyState==='complete'&&document.documentElement.lang===${JSON.stringify(lang)}&&document.documentElement.dataset.page==='explorer'&&document.querySelector('#scene')?.dataset.northPlace===${JSON.stringify(point)}&&document.querySelector('#scene').dataset.orbit==='false'`),'Memorial link failed to settle',35000);
  }
  async function press(id,mobile){
    if(mobile)await tap(d,'#'+id);
    else{await ev(d,`document.getElementById(${JSON.stringify(id)}).focus({preventScroll:true})`);await key(d,'Enter','Enter',13)}
    await stable(d);
  }
  async function verify(lang,visible=false){
    const a=await state();
    assert.equal(a.place,point);assert.equal(a.mode,'false');assert.equal(a.labels,String(visible));
    assert.equal(a.nameText,names[lang]);assert.ok(a.note.includes(notices[lang])&&a.note.includes('1918'));
    assert.ok(Math.abs(a.left-(50+1812.58/87))<.0001&&Math.abs(a.top-(50+21279.94/58))<.0001,'Exact bookmark point');
    assert.ok(a.ring[2]>0&&a.ring[3]>0&&a.ring[2]<=12&&a.ring[3]<=12,'one small hollow ring');
    const [x,y,w,h]=a.view,[rx,ry,rw,rh]=a.ring;
    assert.ok(rx>=x&&ry>=y&&rx+rw<=x+w&&ry+rh<=y+h,'No clipped or off-chart selected marker');
    assert.equal(a.name[2]>0&&a.name[3]>0,visible,'Only the selected name follows Labels');
    if(visible)assert.ok(a.name[0]>=x&&a.name[0]+a.name[2]<=x+w,'No clipped selected name at tested width');
    assert.ok(a.documentWidth<=a.viewport+1,'No page-wide overflow');
  }
  async function filterByKeyboard(){
    const previous=await ev(d,`(()=>{const opts=[...document.querySelector('#place-select').options],i=opts.findIndex(o=>o.value===${JSON.stringify(point)});return opts[i-1]?.value})()`);
    assert.ok(previous&&previous!==point);
    await switchPlace(d,previous);
    await ev(d,"document.querySelector('#place-select').focus({preventScroll:true})");
    await key(d,'ArrowDown','ArrowDown',40);
    await until(async()=>(await state()).place===point,'Keyboard selection did not reach the localized memorial',15000);
    assert.equal(new URL((await state()).url).searchParams.get('place'),point);
  }
  try{
    await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve)});
    d=await openClient(binary,profile);
    const origin='http://127.0.0.1:'+server.address().port;
    const preference=await d.send('Page.addScriptToEvaluateOnNewDocument',{source:"try{localStorage.setItem('harbour.map.display','2d')}catch{}"});
    for(const w of [1180,390])for(const lang of Object.keys(names)){
      await open(candidateUrl(origin,lang,point),lang,w);
      await verify(lang);await press('map-labels',w===390);await verify(lang,true);
      await press('map-labels',w===390);await verify(lang);
      await filterByKeyboard();await verify(lang);
      await switchPlace(d,park);assert.equal((await state()).ring[2],0,'No new ring on the existing broad park');
      await switchPlace(d,'outdoor-tai-tam-country-park-(quarry-bay-extension)');assert.equal((await state()).ring[2],0);
    }
    await d.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:preference.identifier});
    const prev=await d.send('Page.addScriptToEvaluateOnNewDocument',{source:"try{localStorage.setItem('harbour.map.display','3d')}catch{}"});
    await open(candidateUrl(origin,'en',point),'en',1180);await verify('en');
    assert.equal((await state()).pref,'3d','Selected chart bookmark must not overwrite saved 3D');
    await switchPlace(d,park);await assertInPlace(d,'3d',40000);
    await switchPlace(d,point);await assertInPlace(d,'2d');await verify('en');
    await d.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:prev.identifier});
    await d.send('Page.addScriptToEvaluateOnNewDocument',{source:"try{localStorage.setItem('harbour.map.display','2d')}catch{}"});
    await navigate(d,'about:blank');await until(()=>ev(d,"location.href==='about:blank'&&document.readyState==='complete'"),'Offline handoff');
    await d.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    const start=d.c.requests.length,z=fs.readFileSync(path.join(ROOT,'dist',CLASSROOM));checkedClassroom(z);
    for(const [i,file] of [path.join(ROOT,'dist',STANDALONE),...[STANDALONE,'Mountain-Rescue-Map.html'].map((name,i)=>{
      const p=path.join(profile,'memorial-'+i+'.html');fs.writeFileSync(p,classroomMap(z,name));return p})].entries()){
      const lang=Object.keys(names)[i],url=pathToFileURL(file);url.searchParams.set('explore','1');url.searchParams.set('lang',lang);
      url.searchParams.set('place',point);url.hash='scene';
      await open(url.href,lang,390);await verify(lang);
    }
    assert.deepEqual(d.c.requests.slice(start).filter(x=>/^https?:/i.test(x)),[],'Offline map requested network assets');
    t.diagnostic('Marker-only chart checked on the exact hosted and offline artefacts');
  }finally{
    await closeClient(d);
    server.close();try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100})}catch{}
  }
});

test('native Explorer Finder keeps the selected name readable on narrow screens',{timeout:waitBudget(180000)},async()=>{
  const park='outdoor-tai-tam-country-park',extension=park+'-(quarry-bay-extension)';
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-finder-')),server=localServer();
  let d;
  async function check(id){
    const result=await ev(d,`(()=>{
      const s=document.querySelector('#place-select'),name=document.querySelector('#finder-name');
      s.scrollIntoView({block:'center',behavior:'instant'});
      const box=name.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(name);
      const hit=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
      return [s.value,name.textContent===s.selectedOptions[0].label,name.getAttribute('aria-hidden'),
        hit===s,box.width>0&&box.height>0&&box.left>=0&&box.right<=innerWidth,
        [...r.getClientRects()].every(b=>b.left>=box.left&&b.right<=box.right&&b.bottom<=box.bottom),
        document.documentElement.scrollWidth<=innerWidth];
    })()`);
    assert.deepEqual(result,[id,true,'true',true,true,true,true]);
  }
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    d=await openClient(chromePath(),profile);
    await dimensions(d,320);
    await d.send('Page.addScriptToEvaluateOnNewDocument',{source:"localStorage.setItem('harbour.map.display','2d')"});
    await navigate(d,candidateUrl('http://127.0.0.1:'+server.address().port,'en',park));
    await assertInPlace(d,'2d');
    await ev(d,"document.querySelector('#place-select').scrollIntoView({block:'center',behavior:'instant'})");
    const order=await ev(d,"Array.from(document.querySelector('#place-select').options,o=>o.value)");
    for(const width of [320,390]){
      await dimensions(d,width);
      for(const lang of ['en','zh-HK','zh-CN']){
        await ev(d,`(()=>{const l=document.querySelector('#language');l.value='${lang}';l.dispatchEvent(new Event('change',{bubbles:true}))})()`);
        await switchPlace(d,park);await check(park);
        await switchPlace(d,order[order.indexOf(extension)-1]);
        await ev(d,"document.querySelector('#place-select').focus({preventScroll:true})");
        await key(d,'ArrowDown','ArrowDown',40);await stable(d);
        await check(extension);
        await switchPlace(d,'southorn-playground');await check('southorn-playground');
      }
    }
    assert.deepEqual(await ev(d,"Array.from(document.querySelector('#place-select').options,o=>o.value)"),order);
    await tap(d,'#view-3d');await assertInPlace(d,'3d',60000);
    await ev(d,"document.querySelector('#place-select').scrollIntoView({block:'center',behavior:'instant'})");
    await check('southorn-playground');
    const camera=()=>ev(d,"['map-zoom','map-angle','tilt-angle'].map(id=>document.getElementById(id).textContent)");
    const initial=await camera();
    await tap(d,'#map-out');await stable(d);
    const manual=await camera();assert.notEqual(manual[0],initial[0]);
    for(const lang of ['en','zh-HK','zh-CN']){
      await ev(d,`(()=>{const l=document.querySelector('#language');l.value='${lang}';l.dispatchEvent(new Event('change',{bubbles:true}))})()`);
      await check('southorn-playground');await assertInPlace(d,'3d');
      assert.deepEqual(await camera(),manual);
    }
    await tap(d,'#place-select');await key(d,'Escape','Escape',27);
    assert.equal(await ev(d,"document.activeElement.id"),'place-select');
    await check('southorn-playground');
  }finally{
    await closeClient(d);
    server.close();fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
  }
});

test('Finder wraps directly opened standalone and both classroom maps without network',{timeout:waitBudget(180000)},async()=>{
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-finder-offline-'));
  let copy='setup',phase='archive verification';
  const id='outdoor-tai-tam-country-park-(quarry-bay-extension)';
  const names=['Tai Tam Country Park (Quarry Bay Extension)','大潭郊野公園（鰂魚涌擴建部分）','大潭郊野公园（鲗鱼涌扩建部分）'];
  let d;
  try{
    const archive=fs.readFileSync(path.join(ROOT,'dist',CLASSROOM));checkedClassroom(archive);
    const files=[path.join(ROOT,'dist',STANDALONE)];
    for(const name of [STANDALONE,'Mountain-Rescue-Map.html']){
      const file=path.join(profile,name);fs.writeFileSync(file,classroomMap(archive,name));files.push(file);
    }
    d=await openClient(chromePath(),profile);
    await d.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    const start=d.c.requests.length;
    for(const [i,file] of files.entries()){
      copy=['standalone/en/320','classroom/zh-HK/390','rescue/zh-CN/320'][i];
      phase='dimensions';
      await dimensions(d,i===1?390:320);
      const url=pathToFileURL(file);
      url.searchParams.set('explore','1');url.searchParams.set('lang',['en','zh-HK','zh-CN'][i]);
      url.searchParams.set('place','tai-tam-tuk-memorial-stone');url.hash='scene';
      phase='navigation';await navigate(d,url.href);
      phase='memorial readiness';
      await until(()=>ev(d,"location.protocol==='file:'&&document.readyState==='complete'&&document.querySelector('#scene')?.dataset.northPlace==='tai-tam-tuk-memorial-stone'&&!!document.querySelector('#finder-name')"),'Direct-file memorial Finder',35000);
      phase='chart mode';await assertInPlace(d,'2d');
      phase='select park';await switchPlace(d,id);
      phase='visible Finder conditions';
      // The chart-only stop can return to the default/saved 3D view. Finder text
      // is synced separately; check the actual laid-out control without waiting for terrain frames.
      await until(async()=>{
        const state=await ev(d,`(()=>{
          const s=document.querySelector('#place-select'),n=document.querySelector('#finder-name');
          if(!(s instanceof HTMLSelectElement)||!n||!s.selectedOptions.length)return null;
          const b=n.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(n);
          const lines=[...r.getClientRects()],css=getComputedStyle(n);
          return [s.value,s.selectedOptions[0].label,n.textContent,!s.disabled&&!s.closest('[aria-hidden="true"],[inert]'),
            n.getAttribute('aria-hidden'),css.visibility==='visible'&&Number(css.opacity)>0,
            b.width>0&&b.height>0&&b.left>=0&&b.right<=innerWidth,
            lines.length>0&&lines.every(x=>x.left>=b.left&&x.right<=b.right&&x.top>=b.top&&x.bottom<=b.bottom),
            document.documentElement.scrollWidth<=innerWidth];
        })()`);
        assert.deepEqual(state,[id,names[i],names[i],true,'true',true,true,true,true]);
        return true;
      },'Localized Finder label is not readable on this offline map',10000);
    }
    phase='network isolation';
    assert.deepEqual(d.c.requests.slice(start).filter(x=>/^https?:/i.test(x)),[]);
  }catch(error){
    throw new Error('Offline Finder '+copy+' / '+phase+': '+error.message,{cause:error});
  }finally{
    await closeClient(d);
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
  }
});

test('native Bride’s Pool Finder: exact 2D point, localized choice, labels and offline copies',{timeout:waitBudget(240000)},async t=>{
  const id='brides-pool-nature-trail',parks=['outdoor-plover-cove-country-park','outdoor-plover-cove-country-park-(extension)'];
  const names={en:"Bride's Pool Nature Trail (Start and Finish)",'zh-HK':'新娘潭自然教育徑（起點及終點）','zh-CN':'新娘潭自然教育径（起点及终点）'};
  const notes={en:'does not show the waterfall','zh-HK':'並非瀑布的位置','zh-CN':'并不是瀑布的位置'};
  const binary=chromePath(),server=localServer(),profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-brides-pool-'));
  let d;
  const qid=JSON.stringify(id);
  const snapshot=()=>ev(d,"(()=>{const q=s=>document.querySelector(s),scene=q('#scene'),s=q('#place-select'),m=q('#place-marker'),i=m.querySelector('i'),label=m.querySelector('span');const rect=x=>{const b=x?.getBoundingClientRect();return b?[b.x,b.y,b.width,b.height]:[0,0,0,0]};return {selected:s.value,title:s.selectedOptions[0]?.label,group:s.selectedOptions[0]?.parentElement.label,entries:[...s.options].filter(o=>o.value===" + qid + ").map(o=>o.label),finder:q('#finder-name')?.textContent,place:scene.dataset.northPlace,mode:scene.dataset.orbit,labels:q('#map-labels').getAttribute('aria-pressed'),left:m.attributeStyleMap.get('left')?.value,top:m.attributeStyleMap.get('top')?.value,hollow:getComputedStyle(i).backgroundColor,ring:rect(i),label:rect(label),note:q('#place-note').textContent,view:rect(scene),viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,url:location.href,pref:(()=>{try{return localStorage.getItem('harbour.map.display')}catch{return null}})()}})()");
  async function open(url,lang,w){
    await dimensions(d,w);await navigate(d,url);
    await until(()=>ev(d,"document.readyState==='complete'&&document.documentElement.lang==="+JSON.stringify(lang)+"&&document.documentElement.dataset.page==='explorer'&&document.querySelector('#scene')?.dataset.northPlace==="+qid+"&&document.querySelector('#scene').dataset.orbit==='false'"),'Bride’s Pool 2D link failed to settle',35000);
  }
  async function verify(lang,visible=false){
    const a=await snapshot();
    assert.equal(a.selected,id);assert.equal(a.place,id);assert.equal(a.mode,'false');
    assert.deepEqual(a.entries,[names[lang]],'The localized Finder name occurs exactly once for this point');
    assert.equal(a.title,names[lang]);assert.equal(a.finder,names[lang]);
    assert.equal(a.group,{en:'New Territories','zh-HK':'新界','zh-CN':'新界'}[lang]);
    assert.ok(a.note.includes(notes[lang]));assert.equal(new URL(a.url).searchParams.get('place'),id);
    assert.ok(Math.abs(a.left-(50+3294.17/87))<.0001&&Math.abs(a.top-(50-7532.97/58))<.0001,'Exact EPSG:2326-derived bookmark');
    assert.equal(a.labels,String(visible));
    assert.equal(a.hollow,'rgba(0, 0, 0, 0)','The marker does not fill its interior');
    const [x,y,w,h]=a.view,[rx,ry,rw,rh]=a.ring;
    assert.ok(rw>0&&rh>0&&rw<=12&&rh<=12,'One small visible ring');
    assert.ok(rx>=x&&ry>=y&&rx+rw<=x+w&&ry+rh<=y+h,'Ring must be inside the map');
    const [lx,,lw,lh]=a.label;
    assert.equal(lw>0&&lh>0,visible,'Only optional text follows Labels');
    if(visible)assert.ok(lx>=x&&lx+lw<=x+w&&lw<=230,'Selected label fits in the chart');
    assert.ok(a.documentWidth<=a.viewport+1,'No page-wide horizontal overflow');
  }
  async function labels(mobile){
    if(mobile)await tap(d,'#map-labels');
    else{await ev(d,"document.querySelector('#map-labels').focus({preventScroll:true})");await key(d,'Enter','Enter',13)}
    await stable(d);
  }
  async function findByArrow(){
    const previous=await ev(d,"(()=>{const a=[...document.querySelector('#place-select').options],i=a.findIndex(o=>o.value==="+qid+");return a[i-1]?.value})()");
    assert.ok(previous&&previous!==id);await switchPlace(d,previous);
    await ev(d,"document.querySelector('#place-select').focus({preventScroll:true})");
    await key(d,'ArrowDown','ArrowDown',40);
    await until(async()=>(await snapshot()).place===id,'Finder keyboard navigation did not select the localized trail');
  }
  async function findByNativeTypeahead(){
    await switchPlace(d,parks[0]);
    await ev(d,"document.querySelector('#place-select').focus({preventScroll:true})");
    for(const ch of 'bride'){
      const upper=ch.toUpperCase(),vk=upper.charCodeAt(0),p={key:ch,code:'Key'+upper,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk};
      await d.send('Input.dispatchKeyEvent',{type:'rawKeyDown',...p});
      await d.send('Input.dispatchKeyEvent',{type:'char',...p,text:ch,unmodifiedText:ch});
      await d.send('Input.dispatchKeyEvent',{type:'keyUp',...p});
    }
    await until(async()=>(await snapshot()).place===id,'English native Finder name search did not select Bride’s Pool');
  }
  try{
    await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve)});
    d=await openClient(binary,profile);
    const origin='http://127.0.0.1:'+server.address().port;
    const pref=await d.send('Page.addScriptToEvaluateOnNewDocument',{source:"try{localStorage.setItem('harbour.map.display','2d')}catch{}"});
    for(const w of [1180,390])for(const lang of Object.keys(names)){
      await open(candidateUrl(origin,lang,id),lang,w);await verify(lang);
      await labels(w===390);await verify(lang,true);await labels(w===390);await verify(lang);
      await findByArrow();await verify(lang);
      if(lang==='en'&&w===1180){await findByNativeTypeahead();await verify(lang)}
      for(const [index,park] of parks.entries()){
        await switchPlace(d,park);await assertInPlace(d,'2d');
        const a=await snapshot(),[ex,ny]=[[6998,-7134],[9206,-11384]][index];
        assert.equal(a.place,park);assert.equal(a.ring[2],0,'No new ring on the broad country-park bookmark');
        assert.ok(Math.abs(a.left-(50+ex/87))<.0001&&Math.abs(a.top-(50+ny/58))<.0001,'Broad country-park anchor retained');
      }
    }
    await d.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:pref.identifier});
    const pref3d=await d.send('Page.addScriptToEvaluateOnNewDocument',{source:"try{localStorage.setItem('harbour.map.display','3d')}catch{}"});
    await open(candidateUrl(origin,'en',id),'en',390);await verify('en');
    assert.equal((await snapshot()).pref,'3d','Chart-only point does not replace the saved 3D preference');
    await d.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:pref3d.identifier});
    await d.send('Page.addScriptToEvaluateOnNewDocument',{source:"try{localStorage.setItem('harbour.map.display','2d')}catch{}"});
    await navigate(d,'about:blank');await until(()=>ev(d,"location.href==='about:blank'&&document.readyState==='complete'"),'Offline handoff');
    await d.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    const start=d.c.requests.length,z=fs.readFileSync(path.join(ROOT,'dist',CLASSROOM));checkedClassroom(z);
    for(const [index,file] of [path.join(ROOT,'dist',STANDALONE),...[STANDALONE,'Mountain-Rescue-Map.html'].map((name,n)=>{
      const p=path.join(profile,'brides-pool-'+n+'.html');fs.writeFileSync(p,classroomMap(z,name));return p})].entries()){
      const lang=Object.keys(names)[index],url=pathToFileURL(file);
      url.searchParams.set('explore','1');url.searchParams.set('lang',lang);url.searchParams.set('place',id);url.hash='scene';
      await open(url.href,lang,390);await verify(lang);
    }
    assert.deepEqual(d.c.requests.slice(start).filter(x=>/^https?:/i.test(x)),[],'Offline map requested network assets');
    t.diagnostic('Desktop and phone-width chart, native Finder and all three offline map copies checked');
  }finally{
    await closeClient(d);
    server.close();try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100})}catch{}
  }
});


test('CUHK phone picker shows the full localized stop on each disconnected map',{timeout:waitBudget(180000)},async()=>{
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-cuhk-label-'));
  let d;
  try{
    const archive=fs.readFileSync(path.join(ROOT,'dist',CLASSROOM));
    const files=[path.join(ROOT,'dist',STANDALONE)];
    for(const name of [STANDALONE,'Mountain-Rescue-Map.html']){
      const file=path.join(profile,name);fs.writeFileSync(file,classroomMap(archive,name));files.push(file);
    }
    d=await openClient(chromePath(),profile);
    await d.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    const start=d.c.requests.length;
    await dimensions(d,320);
    for(const [i,file] of files.entries()){
      const url=pathToFileURL(file),lang=['en','zh-HK','zh-CN'][i];
      url.search=new URLSearchParams({explore:'1',lang,place:'cuhk-shaw-science'}).toString();
      url.hash='scene';
      await navigate(d,url.href);
      const expected=['Run Run Shaw Science Building','逸夫科學大樓','逸夫科学大楼'][i];
      await until(()=>ev(d,`location.protocol==='file:'&&document.readyState==='complete'&&
        document.querySelector('#cuhk-selected-name')?.textContent===${JSON.stringify(expected)}`),
        'Missing translated CUHK selection '+lang,30000);
      const result=await ev(d,`(()=>{
        const s=document.querySelector('#cuhk-stop'),n=document.querySelector('#cuhk-selected-name');
        const a=s.getBoundingClientRect(),b=n.getBoundingClientRect();
        const range=document.createRange();range.selectNodeContents(n);
        const lines=Array.from(range.getClientRects());
        return [s.value,s.selectedOptions[0].label,n.getAttribute('aria-hidden'),getComputedStyle(n).pointerEvents,
          a.height>=40&&a.width>0&&a.height===b.height&&a.width===b.width,
          lines.length>0&&lines.every(r=>r.left>=b.left&&r.right<=b.right&&r.top>=b.top&&r.bottom<=b.bottom),
          document.documentElement.scrollWidth<=innerWidth];
      })()`);
      assert.deepEqual(result,['cuhk-shaw-science',expected,'true','none',true,true,true],lang);
    }
    assert.deepEqual(d.c.requests.slice(start).filter(x=>/^https?:/i.test(x)),[]);
  }finally{
    await closeClient(d);
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
  }
});

test('Island tram street tracks, guided stops and classroom deep link render in Chrome',{timeout:waitBudget(200000)},async()=>{
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-island-tram-')),server=localServer();
  let d;
  const key='hong-kong-island-tram-4007-1-stop-99310';
  const current=()=>ev(d,"document.querySelector('#scene')?.dataset.northPlace");
  async function visit(url,lang,w){
    await dimensions(d,w);await navigate(d,url);
    await until(async()=>await current()===key&&await ev(d,"document.readyState==='complete'&&document.documentElement.lang==="+JSON.stringify(lang)),'Tram stop link did not settle',40000);
    assert.equal(await ev(d,"document.querySelector('#place-select').value"),key);
    assert.equal(await ev(d,"document.querySelectorAll('#transit-overlay [data-tram-stop]').length"),54);
    assert.equal(await ev(d,"document.querySelectorAll('#transit-overlay .service-track, #transit-overlay .service-vehicle').length"),0);
    assert.equal(await ev(d,"document.querySelectorAll('#rail-traffic [data-tram-track]').length"),2);
    assert.equal(await ev(d,"document.documentElement.scrollWidth<=innerWidth+1"),true);
  }
  try{
    await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve)});
    d=await openClient(chromePath(),profile);
    const origin='http://127.0.0.1:'+server.address().port;
    await d.send('Page.addScriptToEvaluateOnNewDocument',{source:"try{localStorage.setItem('harbour.map.display','2d')}catch{}"});
    await visit(candidateUrl(origin,'en',key),'en',1180);
    await ev(d,"document.querySelector('#map-in').click()");
    assert.equal(await ev(d,"document.querySelector('#map-zoom').textContent"),'2800%');
    await ev(d,"(()=>{const s=document.querySelector('#scene'),r=s.getBoundingClientRect();s.dispatchEvent(new WheelEvent('wheel',{deltaY:-240,ctrlKey:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2,cancelable:true}));})()");
    assert.equal(await ev(d,"document.querySelector('#map-zoom').textContent"),'4000%');
    await ev(d,"[...document.querySelectorAll('#transit-guide button')].find(b=>b.textContent==='Next stop').click()");
    await until(async()=>await current()!==key&&(await current()).startsWith('hong-kong-island-tram-4007-1-stop-'),'Next official tram stop did not open');
    await visit(candidateUrl(origin,'zh-HK',key),'zh-HK',320);
    assert.match(await ev(d,"document.querySelector('#transit-guide strong').textContent"),/筲箕灣/);
    await ev(d,"document.querySelector('#view-3d').click()");
    await assertInPlace(d,'3d',45000);
    await ev(d,"document.querySelector('#map-in').click()");
    assert.equal(await ev(d,"document.querySelector('#map-zoom').textContent"),'4000%');
    assert.equal(await current(),key);
    assert.equal(await ev(d,"document.querySelectorAll('#transit-overlay .service-vehicle').length"),0);
    const offline=pathToFileURL(path.join(ROOT,'dist',STANDALONE));
    offline.searchParams.set('explore','1');offline.searchParams.set('lang','en');offline.searchParams.set('place',key);
    await visit(offline.href,'en',1180);
  }finally{
    await closeClient(d);server.close();
    try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100})}catch{}
  }
});

test('default Explorer maps the frontage and opens photos on demand on phone and desktop',{timeout:waitBudget(150000)},async()=>{
  const server=localServer(),profile=fs.mkdtempSync(path.join(os.tmpdir(),'hd-photo-'));
  let d;
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    d=await openClient(chromePath(),profile);
    await d.send('Page.addScriptToEvaluateOnNewDocument',{source:"localStorage.setItem('harbour.map.display','2d')"});
    for(const [width,slug] of [[390,'hoixe-alc'],[1180,'axa-southside']]){
      await dimensions(d,width);
      await navigate(d,'http://127.0.0.1:'+server.address().port+'/dist/explore.html?place=photo-'+slug+'#scene');
      await until(()=>ev(d,`document.querySelector('.hd-ready #hd-photo:not([hidden])') &&
        document.querySelector('#scene').dataset.northPlace==='photo-${slug}' &&
        document.querySelector('#hd-photo-plan path')?.getAttribute('d')`),'Photo map did not settle',40000);
      assert.ok(await ev(d,"document.querySelector('#hd [data-panel=places]').getBoundingClientRect().width>0"));
      assert.ok(await ev(d,"!document.querySelector('#hd-photo img,#hd-photo canvas,#hd-comparison[open]')"));
      await tap(d,'#hd-photo');
      await until(()=>ev(d,`document.querySelector('#hd-comparison[open] img')?.naturalWidth>0`),
        'Selected photo did not load on demand',40000);
      assert.ok(await ev(d,`document.querySelector('#hd-comparison img').src.endsWith('explorer-photo-${slug}.jpg')`));
    }
  }finally{
    await closeClient(d);server.close();fs.rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100});
  }
});

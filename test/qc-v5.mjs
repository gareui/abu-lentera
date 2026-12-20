import puppeteer from 'puppeteer-core';
import http from 'http';import fs from 'fs';import path from 'path';import{fileURLToPath}from'url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const shots=path.join(root,'test','qc-v5-shots');fs.mkdirSync(shots,{recursive:true});
const MIME={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json'};
const server=http.createServer((req,res)=>{const clean=decodeURIComponent(req.url.split('?')[0]);const p=path.join(root,clean==='/'?'index.html':clean);fs.readFile(p,(e,d)=>{if(e){res.writeHead(404);res.end()}else{res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'text/html'});res.end(d)}})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}/`;
const exe=process.env.HOME+'/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const browser=await puppeteer.launch({executablePath:exe,args:['--no-sandbox']});const page=await browser.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let all=true;const check=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+' '+x);all&&=!!c};
const cdp=await page.createCDPSession();
const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((p,i)=>({x:p[0],y:p[1],id:i}))});
for(const[w,h]of[[844,390],[740,360]]){
 await page.setViewport({width:w,height:h,isMobile:true,hasTouch:true});await page.goto(base,{waitUntil:'networkidle0'});await page.evaluate(()=>localStorage.clear());await page.reload({waitUntil:'networkidle0'});await sleep(400);
 check('landscape no gate '+w,await page.evaluate(()=>document.getElementById('rotateGate').classList.contains('hidden')));
 await page.tap('#startBtn');await sleep(500);
 // tap floor centre/right: must NOT move
 const before=await page.evaluate(()=>({x:window.__abu.P.x,y:window.__abu.P.y}));
 await page.touchscreen.tap(w*0.62,h*0.45);await sleep(900);
 const afterTap=await page.evaluate(()=>({x:window.__abu.P.x,y:window.__abu.P.y}));
 check('tap floor no move '+w,Math.hypot(afterTap.x-before.x,afterTap.y-before.y)<0.05,JSON.stringify({before,afterTap}));
 // analog drag right + attack multitouch
 const atkBox=await page.evaluate(()=>{const r=document.querySelector('[data-act=attack]').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]});
 await touch('touchStart',[[110,h-80]]);await sleep(80);
 await touch('touchMove',[[155,h-80]]);await sleep(500);
 const joyState=await page.evaluate(()=>({x:window.__abu.joy.x,y:window.__abu.joy.y,px:window.__abu.P.x}));
 check('analog moves '+w,joyState.x>0.5&&joyState.px>before.x,JSON.stringify(joyState));
 await touch('touchStart',[[155,h-80],atkBox]);await sleep(250);
 const multi=await page.evaluate(()=>({joy:window.__abu.joy.x,cd:window.__abu.P.atkCd}));
 check('multitouch analog+attack '+w,multi.joy>0.5&&multi.cd>0,JSON.stringify(multi));
 await touch('touchEnd',[]);await sleep(200);
 check('analog release stops '+w,await page.evaluate(()=>window.__abu.joy.x===0&&window.__abu.joy.y===0));
 await page.screenshot({path:path.join(shots,`gameplay-${w}x${h}.png`)});
 check('canon seq9 locks '+w,await page.evaluate(()=>window.__abu.P.seq===9&&document.querySelector('[data-act=skill3] i').textContent.includes('8')&&document.querySelector('[data-act=skill4] i').textContent.includes('7')));
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1);
 check('no overflow '+w,!overflow);
}

// v5 nav flow 844x390: perkemahan -> gerbang MASUK -> reruntuhan -> KELUAR -> boss -> keluar
await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true});await page.goto(base,{waitUntil:'networkidle0'});await page.evaluate(()=>localStorage.clear());await page.reload({waitUntil:'networkidle0'});await sleep(400);
await page.tap('#startBtn');await sleep(500);
check('town nav entry east',await page.evaluate(()=>window.__abu.S.zone==='town'&&window.__abu.nav.entry.x>17&&document.getElementById('objective').textContent.includes('MASUK')));
await page.evaluate(()=>{window.__abu.P.x=15.5;window.__abu.P.y=9});await sleep(600);
await page.screenshot({path:path.join(shots,'gerbang-masuk-844x390.png')});
await page.evaluate(()=>{window.__abu.P.x=18.4;window.__abu.P.y=9;window.__abu.interact()});await sleep(700);
check('entered dungeon',await page.evaluate(()=>window.__abu.S.zone==='dungeon'));
check('dungeon nav exit+boss+path',await page.evaluate(()=>{const n=window.__abu.nav;return n.exit&&n.boss&&n.path.length>=4&&Math.hypot(n.boss.x-n.exit.x,n.boss.y-n.exit.y)>5}));
await page.screenshot({path:path.join(shots,'keluar-reruntuhan-844x390.png')});
await page.evaluate(()=>{const n=window.__abu.nav;window.__abu.P.x=n.boss.x-2.5;window.__abu.P.y=n.boss.y});await sleep(700);
await page.screenshot({path:path.join(shots,'arah-boss-844x390.png')});
check('boss present',await page.evaluate(()=>window.__abu.enemies.some(e=>e.boss&&!e.dead)));
await page.evaluate(()=>{const n=window.__abu.nav;window.__abu.P.x=n.exit.x;window.__abu.P.y=n.exit.y;window.__abu.interact()});await sleep(700);
check('exit back to town',await page.evaluate(()=>window.__abu.S.zone==='town'));
await page.screenshot({path:path.join(shots,'kembali-perkemahan-844x390.png')});

// portrait gate + pause
await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await sleep(500);
check('portrait gate visible',await page.evaluate(()=>!document.getElementById('rotateGate').classList.contains('hidden')&&window.__abu.S.portrait===true));
const pBefore=await page.evaluate(()=>({x:window.__abu.P.x,t:window.__abu.S.time}));await sleep(700);
const pAfter=await page.evaluate(()=>({x:window.__abu.P.x,t:window.__abu.S.time}));
check('portrait paused',pBefore.t===pAfter.t&&pBefore.x===pAfter.x);
await page.screenshot({path:path.join(shots,'portrait-gate-390x844.png')});
await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true});await sleep(500);
check('back landscape gate hidden',await page.evaluate(()=>document.getElementById('rotateGate').classList.contains('hidden')));
await page.screenshot({path:path.join(shots,'landscape-back-844x390.png')});
check('zero console errors',errors.length===0,errors.join(' | '));
await browser.close();server.close();console.log(all?'QC ALL PASS':'QC FAIL');process.exit(all?0:1);

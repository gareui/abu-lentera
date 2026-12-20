import puppeteer from 'puppeteer-core';
import http from 'http';import fs from 'fs';import path from 'path';import{fileURLToPath}from'url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const shots=path.join(root,'test','qc-v3-shots');fs.mkdirSync(shots,{recursive:true});
const MIME={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const server=http.createServer((req,res)=>{const clean=decodeURIComponent(req.url.split('?')[0]);const p=path.join(root,clean==='/'?'index.html':clean);fs.readFile(p,(e,d)=>{if(e){res.writeHead(404);res.end()}else{res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'text/html'});res.end(d)}})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}/`;
const exe=process.env.HOME+'/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const browser=await puppeteer.launch({executablePath:exe,args:['--no-sandbox']});const page=await browser.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let all=true;const check=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+' '+x);all&&=!!c};
for(const[w,h]of[[844,390],[740,360]]){
 await page.setViewport({width:w,height:h,isMobile:true,hasTouch:true});await page.goto(base,{waitUntil:'networkidle0'});await page.evaluate(()=>localStorage.clear());await page.reload({waitUntil:'networkidle0'});await sleep(500);
 if(w===844)await page.screenshot({path:path.join(shots,'title-844x390.png')});
 await page.tap('#startBtn');await sleep(600);
 check('town '+w,await page.evaluate(()=>document.getElementById('zone').textContent.includes('PERKEMAHAN')));
 await page.screenshot({path:path.join(shots,`town-${w}x${h}.png`)});
 // walk east with keyboard to dungeon gate
 await page.keyboard.down('d');await sleep(2600);await page.keyboard.up('d');await sleep(400);
 // if not yet dungeon, teleport via click target repeated
 for(let i=0;i<6;i++){const z=await page.evaluate(()=>document.getElementById('zone').textContent);if(z.includes('RERUNTUHAN'))break;await page.keyboard.down('d');await sleep(900);await page.keyboard.up('d')}
 check('dungeon '+w,await page.evaluate(()=>document.getElementById('zone').textContent.includes('TUDOR')));
 await page.keyboard.down('d');await sleep(1200);await page.keyboard.up('d');
 await page.tap('[data-act="attack"]');await page.tap('[data-act="skill1"]');await page.tap('[data-act="skill2"]');
 check('canon lock seq9 '+w,await page.evaluate(()=>window.__abu.P.seq===9&&document.querySelector('[data-act="skill3"] i').textContent.includes('8')&&document.querySelector('[data-act="skill4"] i').textContent.includes('7')));
 await page.tap('[data-act="skill3"]');await page.tap('[data-act="skill4"]');await sleep(400);
 check('no fire/provoke seq9 '+w,await page.evaluate(()=>window.__abu.fires.length===0&&window.__abu.traps.length>=1));
 // advance 9->8 Provoker
 await page.evaluate(()=>{window.__abu.P.level=3;window.__abu.P.digestion=100;window.__abu.gainXP(1)});await sleep(800);
 await page.evaluate(()=>document.getElementById('advBtn')?.click());await sleep(300);
 check('seq8 provoker '+w,await page.evaluate(()=>window.__abu.P.seq===8));
 await page.tap('[data-act="skill3"]');await sleep(300);
 // advance 8->7 Pyromaniac
 await page.evaluate(()=>{window.__abu.P.level=6;window.__abu.P.digestion=100;window.__abu.P.mp=99;window.__abu.gainXP(1)});await sleep(800);
 await page.evaluate(()=>document.getElementById('advBtn')?.click());await sleep(300);
 check('seq7 pyromaniac '+w,await page.evaluate(()=>window.__abu.P.seq===7));
 await page.tap('[data-act="skill4"]');await sleep(500);
 check('fire unlocked seq7 '+w,await page.evaluate(()=>window.__abu.fires.length>0));
 await page.screenshot({path:path.join(shots,`dungeon-${w}x${h}.png`)});
 await page.evaluate(()=>document.querySelector('.choice')?.click());await sleep(300);await page.tap('#invBtn');await sleep(500);
 check('inventory '+w,await page.evaluate(()=>!document.getElementById('panel').classList.contains('hidden')));
 await page.screenshot({path:path.join(shots,`inventory-${w}x${h}.png`)});
 await page.evaluate(()=>document.getElementById('closeBtn')?.click());
 if(w===844){await page.evaluate(()=>{document.querySelector('.choice')?.click()});await sleep(400);await page.evaluate(()=>{const b=window.__abu.enemies.find(e=>e.boss);window.__abu.P.x=b.x-3;window.__abu.P.y=b.y});await sleep(900);await page.screenshot({path:path.join(shots,'boss-844x390.png')});check('boss bar',await page.evaluate(()=>!document.getElementById('bossbar').classList.contains('hidden')))}
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1);
 check('no overflow '+w,!overflow);
}
check('zero console errors',errors.length===0,errors.join(' | '));
await browser.close();server.close();console.log(all?'QC ALL PASS':'QC FAIL');process.exit(all?0:1);

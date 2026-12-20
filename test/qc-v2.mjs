import puppeteer from 'puppeteer-core';
import http from 'http';import fs from 'fs';import path from 'path';import{fileURLToPath}from'url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const shots=path.join(root,'test','qc-v2-shots');fs.mkdirSync(shots,{recursive:true});
const MIME={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const server=http.createServer((req,res)=>{const clean=decodeURIComponent(req.url.split('?')[0]);const p=path.join(root,clean==='/'?'index.html':clean);fs.readFile(p,(e,d)=>{if(e){res.writeHead(404);res.end()}else{res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'text/html'});res.end(d)}})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}/`;
const exe=process.env.HOME+'/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const browser=await puppeteer.launch({executablePath:exe,args:['--no-sandbox']});const page=await browser.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let all=true;const check=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+' '+x);all&&=!!c};
for(const[w,h]of[[844,390],[740,360]]){
 await page.setViewport({width:w,height:h,isMobile:true,hasTouch:true});await page.goto(base,{waitUntil:'networkidle0'});await sleep(500);
 if(w===844)await page.screenshot({path:path.join(shots,'title-844x390.png')});
 await page.tap('#startBtn');await sleep(600);
 check('town '+w,await page.evaluate(()=>document.getElementById('zone').textContent.includes('TINGEN')));
 await page.screenshot({path:path.join(shots,`town-${w}x${h}.png`)});
 // walk east with keyboard to dungeon gate
 await page.keyboard.down('d');await sleep(2600);await page.keyboard.up('d');await sleep(400);
 // if not yet dungeon, teleport via click target repeated
 for(let i=0;i<6;i++){const z=await page.evaluate(()=>document.getElementById('zone').textContent);if(z.includes('RERUNTUHAN'))break;await page.keyboard.down('d');await sleep(900);await page.keyboard.up('d')}
 check('dungeon '+w,await page.evaluate(()=>document.getElementById('zone').textContent.includes('RERUNTUHAN')));
 await page.keyboard.down('d');await sleep(1200);await page.keyboard.up('d');
 await page.tap('[data-act="attack"]');await page.tap('[data-act="skill1"]');await page.tap('[data-act="skill4"]');await page.tap('[data-act="skill2"]');await sleep(700);
 await page.screenshot({path:path.join(shots,`dungeon-${w}x${h}.png`)});
 await page.evaluate(()=>document.querySelector('.choice')?.click());await sleep(300);await page.tap('#invBtn');await sleep(500);
 check('inventory '+w,await page.evaluate(()=>!document.getElementById('panel').classList.contains('hidden')));
 await page.screenshot({path:path.join(shots,`inventory-${w}x${h}.png`)});
 await page.evaluate(()=>document.getElementById('closeBtn')?.click());
 if(w===844){await page.evaluate(()=>{const b=window.__abu.enemies.find(e=>e.boss);window.__abu.P.x=b.x-3;window.__abu.P.y=b.y});await sleep(900);await page.screenshot({path:path.join(shots,'boss-844x390.png')});check('boss bar',await page.evaluate(()=>!document.getElementById('bossbar').classList.contains('hidden')))}
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1);
 check('no overflow '+w,!overflow);
}
check('zero console errors',errors.length===0,errors.join(' | '));
await browser.close();server.close();console.log(all?'QC ALL PASS':'QC FAIL');process.exit(all?0:1);

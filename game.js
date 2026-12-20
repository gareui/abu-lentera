'use strict';
const $=id=>document.getElementById(id), cv=$('game'), ctx=cv.getContext('2d');
let W=0,H=0,DPR=1;function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}addEventListener('resize',resize);resize();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), rnd=(a,b)=>a+Math.random()*(b-a), irnd=(a,b)=>Math.floor(rnd(a,b+1)), pick=a=>a[Math.floor(Math.random()*a.length)];
// ---------- Loot logic (tested) ----------
const SLOTS=['senjata','perisai','helm','zirah','sepatu','cincin'];
const BASE={senjata:{icon:'🔫',name:'Senapan Hunter',dmg:13},perisai:{icon:'🛡',name:'Perisai Tudor',armor:8},helm:{icon:'🪖',name:'Helm Pemburu',armor:4},zirah:{icon:'🥋',name:'Zirah Perang',armor:10},sepatu:{icon:'🥾',name:'Sepatu Reruntuhan',speed:4},cincin:{icon:'💍',name:'Cincin Perang',crit:3}};
const AFFIX=[['dmg','Damage',4,14],['crit','Crit %',2,9],['life','Nyawa',10,45],['armor','Armor',3,14],['resist','Resist %',3,12],['speed','Gerak %',2,8],['haste','Haste %',3,12],['mana','Spirituality',8,30]];
function rollItem(level=1,forceRarity){const r=Math.random();const rarity=forceRarity||(r<.04?'unique':r<.24?'rare':r<.62?'magic':'normal');const slot=pick(SLOTS),base=BASE[slot];const n=rarity==='normal'?0:rarity==='magic'?irnd(1,2):rarity==='rare'?irnd(3,4):4;const pool=[...AFFIX],affixes=[];for(let i=0;i<n;i++){const a=pool.splice(irnd(0,pool.length-1),1)[0];affixes.push({key:a[0],label:a[1],value:Math.round(rnd(a[2],a[3])*(1+level*.12))})}
 const stats={};for(const[k,v]of Object.entries(base))if(typeof v==='number')stats[k]=Math.round(v*(1+level*.15)*(rarity==='unique'?1.7:rarity==='rare'?1.3:1));for(const a of affixes)stats[a.key]=(stats[a.key]||0)+a.value;
 return{id:Date.now()+Math.random(),slot,icon:base.icon,name:(rarity==='unique'?'Sealed Artifact · ':'')+base.name,side:rarity==='unique'?'⚠ madness + saat dipakai':null,rarity,level,stats,affixes,sockets:rarity==='rare'||rarity==='unique'?1:0,gem:null,value:Math.round(8+level*5+affixes.length*14+(rarity==='unique'?120:0))}}
function itemPower(it){return Object.values(it.stats).reduce((s,v)=>s+v,0)+(it.gem?18:0)}
// ---------- State ----------
const S={zone:'town',time:0,started:false,gold:40,potions:3,kills:0,bossDead:false,shake:0,hitstop:0};
const P={x:4,y:9,hp:140,maxhp:140,mp:70,maxmp:70,level:1,xp:0,xpNext:60,seq:9,digestion:0,madness:0,vision:0,dir:1,face:{x:1,y:0},atkCd:0,cds:{skill1:0,skill2:0,skill3:0,skill4:0},shield:0,invuln:0,passives:{},anim:0};
let equip={senjata:rollItem(1,'normal'),perisai:rollItem(1,'normal')}, bag=[], stash=[];
let enemies=[],drops=[],particles=[],floaters=[],telegraphs=[],projectiles=[],fires=[],traps=[];
let walls=new Set(), mapW=20,mapH=20, decor=[], nav={entry:null,exit:null,boss:null,path:[]};
const key=(x,y)=>x+','+y, solid=(x,y)=>x<0||y<0||x>=mapW||y>=mapH||walls.has(key(Math.floor(x),Math.floor(y)));
function stats(){const st={dmg:10,crit:5,life:0,armor:0,resist:0,speed:0,haste:0,mana:0};for(const it of Object.values(equip)){if(!it)continue;for(const[k,v]of Object.entries(it.stats))st[k]=(st[k]||0)+v;if(it.gem)st[it.gem.key]=(st[it.gem.key]||0)+it.gem.value}
 st.dmg+=P.level*2+(P.passives.kuat||0)*6;st.life+=(P.passives.nyawa||0)*35;st.crit+=(P.passives.kritis||0)*6;st.haste+=(P.passives.cepat||0)*10;st.armor+=(P.passives.baja||0)*8;return st}
function refreshMax(){const st=stats(),oh=P.maxhp,om=P.maxmp;P.maxhp=140+st.life+(P.level-1)*14;P.maxmp=60+st.mana+(P.level-1)*5;P.hp=clamp(P.hp+(P.maxhp-oh),1,P.maxhp);P.mp=clamp(P.mp+(P.maxmp-om),0,P.maxmp)}
// ---------- Maps ----------
function buildTown(){S.zone='town';mapW=20;mapH=18;walls=new Set();decor=[];enemies=[];drops=[];telegraphs=[];projectiles=[];
 for(let x=0;x<mapW;x++){walls.add(key(x,0));walls.add(key(x,mapH-1))}for(let y=0;y<mapH;y++){walls.add(key(0,y));walls.add(key(mapW-1,y))}
 [[3,3],[4,3],[3,4],[15,3],[16,3],[15,4],[8,14],[9,14]].forEach(([x,y])=>walls.add(key(x,y)));
 for(let i=0;i<26;i++)decor.push({x:rnd(1,19),y:rnd(1,17),t:pick(['fire','tent','banner','stone','grass'])});
 nav={entry:{x:18.4,y:9},exit:null,boss:null,path:[{x:10,y:9},{x:18.4,y:9}]};
 P.x=4;P.y=9;$('zone').textContent='PERKEMAHAN';$('objective').textContent='➤ MASUK Tudor · timur';$('bossbar').classList.add('hidden');toast('⛺ Perkemahan · ➤ gerbang timur')}
function buildDungeon(){S.zone='dungeon';mapW=30;mapH=30;walls=new Set();decor=[];enemies=[];drops=[];telegraphs=[];projectiles=[];
 for(let x=0;x<mapW;x++)for(let y=0;y<mapH;y++)walls.add(key(x,y));
 const rooms=[];let tries=0;while(rooms.length<8&&tries++<300){const w=irnd(4,7),h=irnd(4,6),x=irnd(1,mapW-w-1),y=irnd(1,mapH-h-1);if(rooms.some(r=>x<r.x+r.w+1&&x+w+1>r.x&&y<r.y+r.h+1&&y+h+1>r.y))continue;rooms.push({x,y,w,h,cx:x+w/2,cy:y+h/2})}
 rooms.sort((a,b)=>(a.cx+a.cy)-(b.cx+b.cy));
 for(const r of rooms)for(let x=r.x;x<r.x+r.w;x++)for(let y=r.y;y<r.y+r.h;y++)walls.delete(key(x,y));
 for(let i=1;i<rooms.length;i++){let{x,y}={x:Math.floor(rooms[i-1].cx),y:Math.floor(rooms[i-1].cy)};const tx=Math.floor(rooms[i].cx),ty=Math.floor(rooms[i].cy);while(x!==tx){walls.delete(key(x,y));x+=Math.sign(tx-x)}while(y!==ty){walls.delete(key(x,y));y+=Math.sign(ty-y)}walls.delete(key(x,y))}
 nav={entry:{x:rooms[0].cx,y:rooms[0].cy},exit:{x:rooms[0].cx,y:rooms[0].cy},boss:{x:rooms[rooms.length-1].cx,y:rooms[rooms.length-1].cy},path:rooms.map(r=>({x:r.cx,y:r.cy}))};
 P.x=rooms[0].cx+1.3;P.y=rooms[0].cy;
 rooms.slice(1,-1).forEach((r,i)=>{const n=irnd(3,5);for(let j=0;j<n;j++)spawnEnemy(r.cx+rnd(-1.5,1.5),r.cy+rnd(-1.5,1.5),i>=rooms.length-4)}); 
 const br=rooms[rooms.length-1];spawnBoss(br.cx,br.cy);
 for(let i=0;i<44;i++){const x=irnd(1,mapW-2),y=irnd(1,mapH-2);if(!solid(x,y))decor.push({x,y,t:pick(['bone','rubble','altar','banner','stone'])})}
 $('zone').textContent='RERUNTUHAN TUDOR';$('objective').textContent='♛ boss di ujung ➤ · ⌂ KELUAR di belakang';toast('🏰 Tudor · ⌂ keluar · ♛ boss ➤')}
function spawnEnemy(x,y,elite=false){const types=[{n:'Penjaga Reruntuhan',hp:60,dmg:9,sp:1.5,c:'#8a7a68',icon:'🛡'},{n:'Prajurit Tudor Bangkit',hp:52,dmg:12,sp:1.9,c:'#7a6a55',icon:'⚔'},{n:'Cultist Api',hp:48,dmg:11,sp:1.35,c:'#a84a3a',icon:'🔥',ranged:true},{n:'Monster Seq. Rendah',hp:46,dmg:13,sp:2.15,c:'#6e7a5a',icon:'🦴'}];const t=pick(types);const af=elite?pick(['Cepat','Berduri','Membara','Keras']):null;
 enemies.push({x,y,...t,maxhp:t.hp*(elite?3.2:1)*(1+P.level*.12),hp:t.hp*(elite?3.2:1)*(1+P.level*.12),dmg:t.dmg*(elite?1.6:1),sp:t.sp*(af==='Cepat'?1.45:1),elite,af,cd:rnd(.2,1),flash:0,anim:rnd(0,6)})}
function spawnBoss(x,y){enemies.push({x,y,n:'Roh Ksatria Tudor',hp:950,maxhp:950,dmg:24,sp:1.25,c:'#6e3a2a',icon:'♛',boss:true,elite:true,af:'Raja',cd:1,flash:0,anim:0,phase:1,special:4})}
// ---------- Combat ----------
function toast(t){const e=$('toast');e.textContent=t;e.style.opacity=1;clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.opacity=0,1800)}
function floater(x,y,text,c='#fff'){floaters.push({x,y,text,c,t:0})}
function burst(x,y,c,n=10){for(let i=0;i<n;i++)particles.push({x,y,vx:rnd(-2,2),vy:rnd(-2,2),t:0,life:rnd(.25,.6),c})}
function hurtEnemy(e,mult=1,knock=0){const st=stats();const crit=Math.random()*100<st.crit;let dmg=Math.round(st.dmg*mult*rnd(.85,1.15)*(crit?1.8:1));e.hp-=dmg;e.flash=.12;floater(e.x,e.y-.7,(crit?dmg+'!':dmg),crit?'#ffe36e':'#fff');burst(e.x,e.y,crit?'#ffe36e':'#ff8a6b',crit?14:7);S.hitstop=crit?.045:.02;
 if(knock){const d=Math.max(.1,dist(P,e));e.x+=(e.x-P.x)/d*knock;e.y+=(e.y-P.y)/d*knock;if(solid(e.x,e.y)){e.x-=(e.x-P.x)/d*knock;e.y-=(e.y-P.y)/d*knock}}
 if(e.af==='Berduri')damagePlayer(4,true);
 if(e.hp<=0)killEnemy(e)}
function killEnemy(e){e.dead=true;S.kills++;burst(e.x,e.y,'#c9b8ff',e.boss?60:18);gainXP(e.boss?160:e.elite?55:18);S.gold+=e.boss?150:e.elite?irnd(18,35):irnd(2,9);
 const chance=e.boss?1:e.elite?.9:.22;if(Math.random()<chance)drops.push({x:e.x+rnd(-.4,.4),y:e.y+rnd(-.4,.4),item:rollItem(P.level+(e.elite?1:0),e.boss?'unique':undefined)});
 if(Math.random()<.16)drops.push({x:e.x,y:e.y,gem:pick([{key:'dmg',label:'Charm Perang +8 Damage',value:8,icon:'🔶'},{key:'life',label:'Charm Darah +30 Nyawa',value:30,icon:'🔴'},{key:'crit',label:'Charm Hunter +6 Crit',value:6,icon:'🟣'}])});
 if(e.elite||Math.random()<.07)drops.push({x:e.x+.5,y:e.y,gem:{key:'char',label:'Characteristic Red Priest',value:0,icon:'◆'}});
 if(Math.random()<.2)drops.push({x:e.x-.5,y:e.y,gem:{key:'mat',label:'Bahan Potion Hunter',value:0,icon:'🌿'}});
 if(e.boss){S.bossDead=true;$('bossbar').classList.add('hidden');toast('♛ Roh Ksatria Tudor tumbang!');$('objective').textContent='✦ loot · ⌂ KELUAR ikuti panah'}save()}
function damagePlayer(amount,ignore=false){if(P.invuln>0||S.zone==='town')return;const st=stats();let dmg=Math.max(1,Math.round(amount*(1-clamp(st.armor,0,60)/130)*(ignore?1:1-clamp(st.resist,0,60)/100)));if(P.shield>0){const absorbed=Math.min(P.shield,dmg);P.shield-=absorbed;dmg-=absorbed}
 P.hp-=dmg;P.invuln=.35;S.shake=.18;floater(P.x,P.y-.9,'-'+dmg,'#ff8a7a');burst(P.x,P.y,'#ff6b5e',8);if(P.hp<=0){P.hp=Math.round(P.maxhp*.55);S.gold=Math.max(0,S.gold-30);toast('⛺ Pemburu menyelamatkanmu · -30 ✦');buildTown()}}
function nearestEnemy(range=3){let best=null,bd=range;for(const e of enemies){if(e.dead)continue;const d=dist(P,e);if(d<bd){bd=d;best=e}}return best}
function attack(){if(P.atkCd>0)return;const st=stats();P.atkCd=.5/(1+st.haste/100);const e=nearestEnemy(6.5);P.anim=.22;if(e){P.face={x:e.x-P.x,y:e.y-P.y};const d=Math.max(.1,dist(P,e));projectiles.push({x:P.x,y:P.y,vx:(e.x-P.x)/d*11,vy:(e.y-P.y)/d*11,dmg:0,mult:1,friendly:true,t:0});burst(P.x,P.y,'#ffe9b0',4)}else burst(P.x+P.face.x*.5,P.y+P.face.y*.5,'#ffc45e',3)}
function addMadness(n){P.madness=clamp(P.madness+n,0,100);if(P.madness>=85&&Math.random()<.5){floater(P.x,P.y-1.2,'bisikan…','#c99aff');damagePlayer(6,true)}}
function skill(n){if(P.cds['skill'+n]>0)return;
 if(n===3&&P.seq>8)return toast('📣 Provoke · 🔒 Seq.8 Provoker');
 if(n===4&&P.seq>7)return toast('🔥 Pyromaniac · 🔒 Seq.7');
 if(n===1){if(P.mp<8)return toast('Spirituality kurang');P.mp-=8;P.cds.skill1=5;addMadness(1);traps.push({x:P.x,y:P.y,t:0});if(traps.length>3)traps.shift();burst(P.x,P.y,'#d8c9a8',10);toast('🎯 Hunter Trap')}
 if(n===2){if(P.mp<8)return toast('Spirituality kurang');P.mp-=8;P.cds.skill2=6;P.vision=5;addMadness(2);burst(P.x,P.y,'#ffe9b0',18);toast('👁 Hunter Senses')}
 if(n===3){if(P.mp<14)return toast('Spirituality kurang');P.mp-=14;P.cds.skill3=8;addMadness(3);let hit=0;enemies.filter(e=>!e.dead&&dist(P,e)<4.6).forEach(e=>{e.weak=4;e.provoked=4;hit++;floater(e.x,e.y-.8,'📣','#ffb03d')});P.shield=Math.max(P.shield,25+P.level*5);burst(P.x,P.y,'#ffb03d',26);toast('📣 Provoke · '+hit+' terpancing')}
 if(n===4){if(P.mp<22)return toast('Spirituality kurang');P.mp-=22;P.cds.skill4=7;addMadness(5);const e=nearestEnemy(7);const d=e?Math.max(.1,dist(P,e)):1;projectiles.push({x:P.x,y:P.y,vx:e?(e.x-P.x)/d*9:P.face.x*9,vy:e?(e.y-P.y)/d*9:P.face.y*9,dmg:0,mult:2.4,friendly:true,fire:true,t:0});
  const fx=e?e.x:P.x+P.face.x*3,fy=e?e.y:P.y+P.face.y*3;for(let i=-1;i<=1;i++)fires.push({x:fx+i*.8,y:fy+i*.4,t:0});burst(P.x,P.y,'#ff9a3d',34);S.shake=.22;toast('🔥 Fire Raven · Fire Wall')}}
function potion(){if(S.potions<=0)return toast('Potion habis — apoteker perkemahan');if(P.hp>=P.maxhp)return;S.potions--;P.hp=clamp(P.hp+P.maxhp*.45,0,P.maxhp);burst(P.x,P.y,'#ff8ab0',18);toast('🧪 +45% HP')}
function gainXP(n){P.xp+=n;P.digestion=clamp(P.digestion+n*.22,0,100);if(P.digestion>=100&&((P.seq===9&&P.level>=3)||(P.seq===8&&P.level>=6)))setTimeout(advancePanel,500);while(P.xp>=P.xpNext){P.xp-=P.xpNext;P.level++;P.xpNext=Math.round(P.xpNext*1.45);refreshMax();P.hp=P.maxhp;P.mp=P.maxmp;setTimeout(levelPanel,350);toast('◆ Level '+P.level)}}
// ---------- Input ----------
const keys={},joy={x:0,y:0,id:null};
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key===' ')attack();if(e.key==='1')skill(1);if(e.key==='2')skill(2);if(e.key==='3')skill(3);if(e.key.toLowerCase()==='r')potion();if(e.key.toLowerCase()==='i')inventoryPanel();if(e.key.toLowerCase()==='e')interact()});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
document.querySelectorAll('#actions button,#interactBtn').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();b.classList.add('pressed');if(b.id==='interactBtn')return interact();const a=b.dataset.act;a==='attack'?attack():a==='potion'?potion():skill(+a.slice(-1))});['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,()=>b.classList.remove('pressed')))});
const joyEl=$('joy'),knob=$('joyknob'),joyZone=$('joyZone');let joyCx=0,joyCy=0;
function joyMove(e){let dx=e.clientX-joyCx,dy=e.clientY-joyCy;const m=Math.hypot(dx,dy),max=46;if(m>max){dx*=max/m;dy*=max/m}const dead=6;joy.x=Math.abs(dx)<dead?0:dx/max;joy.y=Math.abs(dy)<dead?0:dy/max;knob.style.transform=`translate(${dx}px,${dy}px)`}
joyZone.addEventListener('pointerdown',e=>{if(joy.id!==null)return;e.preventDefault();joy.id=e.pointerId;joyZone.setPointerCapture(e.pointerId);joyCx=e.clientX;joyCy=e.clientY;joyEl.style.left=(joyCx-56)+'px';joyEl.style.top=(joyCy-56)+'px';joyEl.style.bottom='auto';joyEl.classList.add('active');joyMove(e)});
joyZone.addEventListener('pointermove',e=>{if(e.pointerId===joy.id)joyMove(e)});
const joyEnd=e=>{if(e.pointerId!==joy.id)return;joy.id=null;joy.x=joy.y=0;knob.style.transform='';joyEl.classList.remove('active');joyEl.style.left='';joyEl.style.top='';joyEl.style.bottom=''};
joyZone.addEventListener('pointerup',joyEnd);joyZone.addEventListener('pointercancel',joyEnd);
// v4: lantai tidak bisa disentuh untuk jalan — gerak hanya analog kiri / WASD PC.
cv.addEventListener('pointerdown',e=>e.preventDefault());
$('invBtn').onclick=()=>inventoryPanel();$('charBtn').onclick=()=>charPanel();
function interactTarget(){if(S.zone==='town'){if(Math.hypot(P.x-6,P.y-5)<2)return{type:'smith',label:'⛺'};if(Math.hypot(P.x-13,P.y-5)<2)return{type:'pasar',label:'🌿'};if(Math.hypot(P.x-10,P.y-13)<2)return{type:'apoteker',label:'⚗'};if(nav.entry&&dist(P,nav.entry)<2.2)return{type:'dungeon',label:'➤'}}
 else{if(nav.exit&&dist(P,nav.exit)<1.8)return{type:'town',label:'⌂'};const d=drops.find(d=>dist(P,d)<1.2);if(d)return{type:'drop',label:'✦',drop:d}}return null}
function interact(){const t=interactTarget();if(!t)return;if(t.type==='smith')blackthornPanel();if(t.type==='pasar')smithPanel();if(t.type==='apoteker')apotekerPanel();if(t.type==='dungeon')buildDungeon();if(t.type==='town')buildTown();
 if(t.type==='drop'){const d=t.drop;drops.splice(drops.indexOf(d),1);if(d.gem&&d.gem.key==='char'){P.digestion=clamp(P.digestion+25,0,100);S.gold+=40;toast('◆ Characteristic Red Priest · digestion +25%')}else if(d.gem&&d.gem.key==='mat'){S.gold+=12;P.madness=clamp(P.madness-12,0,100);toast('🌿 Bahan potion Hunter · madness ↓')}else if(d.gem){bag.push({gemItem:d.gem,id:Math.random(),name:d.gem.label,icon:d.gem.icon,rarity:'magic',slot:'permata',stats:{},affixes:[],value:25});toast(d.gem.icon+' '+d.gem.label)}else{bag.push(d.item);toast(d.item.icon+' '+d.item.name+' · '+d.item.rarity)}save()}}
// ---------- Panels ----------
function showPanel(html){const p=$('panel');p.innerHTML=`<div class="sheet">${html}</div>`;p.classList.remove('hidden');p.onclick=e=>{if(e.target===p)closePanel()}}
function closePanel(){$('panel').classList.add('hidden')}
function statText(it){if(it.gemItem)return it.gemItem.label;const names={dmg:'Damage',crit:'Crit %',life:'Nyawa',armor:'Armor',resist:'Resist %',speed:'Gerak %',haste:'Haste %',mana:'Spirituality'};return Object.entries(it.stats).map(([k,v])=>`+${v} ${names[k]||k}`).join('<br>')+(it.sockets?`<br>◈ socket ${it.gem?it.gem.icon+' '+it.gem.label:'kosong'}`:'')}
function itemCard(it,i,ctx){const cur=equip[it.slot];const delta=cur?itemPower(it)-itemPower(cur):itemPower(it);return`<div class="item ${it.rarity}" data-i="${i}" data-ctx="${ctx}"><b>${it.icon} ${it.name}</b><small>${it.rarity} · ${it.slot}${cur&&ctx==='bag'?` · <span style="color:${delta>=0?'#7dffd4':'#ff8a7a'}">${delta>=0?'+':''}${delta}</span>`:''}<br>${statText(it)}<br>✦ ${it.value}</small></div>`}
function inventoryPanel(stashMode=false){let sel=null;const render=()=>{showPanel(`<h2>🎒 TAS ${stashMode?'· 📦 PETI':''}</h2><small>Tap item → pasang / jual / simpan. Permata: tap permata lalu item bersocket.</small>
 <h3>Terpasang</h3><div class="grid">${Object.values(equip).filter(Boolean).map((it,i)=>itemCard(it,i,'equip')).join('')||'<small>kosong</small>'}</div>
 <h3>Tas (${bag.length})</h3><div class="grid">${bag.map((it,i)=>itemCard(it,i,'bag')).join('')||'<small>kosong — cari loot di dungeon</small>'}</div>
 ${stashMode?`<h3>Peti (${stash.length})</h3><div class="grid">${stash.map((it,i)=>itemCard(it,i,'stash')).join('')||'<small>kosong</small>'}</div>`:''}
 <div class="row">${sel?`<button id="useBtn">${sel.ctx==='bag'?(sel.it.gemItem?'Pilih item bersocket':'⚔ Pasang'):sel.ctx==='stash'?'Ambil':'Lepas'}</button><button id="sellBtn" class="ghost">Jual ✦${sel.it.value}</button>${stashMode&&sel.ctx==='bag'?'<button id="stashBtn" class="ghost">📦 Simpan</button>':''}`:''}<button id="closeBtn" class="ghost">✕ Tutup</button></div>`);
 document.querySelectorAll('.item').forEach(el=>el.onclick=()=>{const ctx=el.dataset.ctx,i=+el.dataset.i;const it=ctx==='bag'?bag[i]:ctx==='stash'?stash[i]:Object.values(equip).filter(Boolean)[i];
   if(sel&&sel.it.gemItem&&it.sockets&&!it.gem){it.gem=sel.it.gemItem;bag.splice(bag.indexOf(sel.it),1);sel=null;toast('◈ Permata terpasang');refreshMax();save();render();return}
   sel={it,ctx,i};render()});
 $('closeBtn').onclick=closePanel;
 if(sel){$('useBtn').onclick=()=>{if(sel.ctx==='bag'&&!sel.it.gemItem){const old=equip[sel.it.slot];equip[sel.it.slot]=sel.it;bag.splice(bag.indexOf(sel.it),1);if(old)bag.push(old);toast('⚔ '+sel.it.name)}else if(sel.ctx==='stash'){bag.push(sel.it);stash.splice(stash.indexOf(sel.it),1)}else if(sel.ctx==='equip'){bag.push(sel.it);delete equip[sel.it.slot]}sel=null;refreshMax();save();render()};
  $('sellBtn').onclick=()=>{S.gold+=sel.it.value;const arr=sel.ctx==='bag'?bag:sel.ctx==='stash'?stash:null;if(arr)arr.splice(arr.indexOf(sel.it),1);else delete equip[sel.it.slot];sel=null;refreshMax();save();render()};
  const sb=$('stashBtn');if(sb)sb.onclick=()=>{stash.push(sel.it);bag.splice(bag.indexOf(sel.it),1);sel=null;save();render()}}};render()}
function blackthornPanel(){showPanel(`<h2>⛺ PERKEMAHAN PEMBURU</h2><small>Gerbang Reruntuhan Tudor · Seq.${P.seq} · digestion ${Math.floor(P.digestion)}% · madness ${Math.floor(P.madness)}%</small><div class="row"><button id="healBtn">♥ Pulih + madness ↓</button><button id="stashBtn2" class="ghost">📦 Peti</button><button id="closeBtn" class="ghost">✕</button></div>`);
 $('healBtn').onclick=()=>{P.hp=P.maxhp;P.mp=P.maxmp;P.madness=clamp(P.madness-35,0,100);toast('⛺ Pulih');save();closePanel()};$('stashBtn2').onclick=()=>inventoryPanel(true);$('closeBtn').onclick=closePanel}
function apotekerPanel(){showPanel(`<h2>⚗ APOTEKER</h2><small>✦ ${S.gold} · 🧪 ${S.potions} · madness ${Math.floor(P.madness)}%</small><div class="row"><button id="buyPot2">🧪 Potion ✦25</button><button id="calmBtn">🌿 Penenang ✦15</button><button id="closeBtn" class="ghost">✕</button></div>`);
 $('buyPot2').onclick=()=>{if(S.gold<25)return toast('✦ kurang');S.gold-=25;S.potions++;save();apotekerPanel()};$('calmBtn').onclick=()=>{if(S.gold<15)return toast('✦ kurang');S.gold-=15;P.madness=clamp(P.madness-40,0,100);save();apotekerPanel()};$('closeBtn').onclick=closePanel}
function smithPanel(){const stock=[rollItem(P.level),rollItem(P.level),rollItem(P.level+1)];const render=()=>showPanel(`<h2>🌿 PENJUAL BAHAN BEYONDER</h2><small>✦ ${S.gold} · 🧪 ${S.potions}</small><div class="grid">${stock.map((it,i)=>itemCard(it,i,'shop')).join('')}</div>
 <div class="row"><button id="buyPot">🧪 Potion ✦25</button><button id="heal">♥ Sembuh ✦20</button><button id="closeBtn" class="ghost">✕</button></div>`);
 render();document.querySelectorAll('.item').forEach(el=>el.onclick=()=>{const it=stock[+el.dataset.i];if(S.gold<it.value)return toast('✦ kurang');S.gold-=it.value;bag.push(it);stock.splice(+el.dataset.i,1);toast(it.icon+' dibeli');save();render();smithBind()});
 function smithBind(){document.querySelectorAll('.item').forEach(el=>el.onclick=()=>{const it=stock[+el.dataset.i];if(S.gold<it.value)return toast('✦ kurang');S.gold-=it.value;bag.push(it);stock.splice(+el.dataset.i,1);save();render();smithBind()});
  $('buyPot').onclick=()=>{if(S.gold<25)return toast('✦ kurang');S.gold-=25;S.potions++;save();render();smithBind()};$('heal').onclick=()=>{if(S.gold<20)return toast('✦ kurang');S.gold-=20;P.hp=P.maxhp;P.mp=P.maxmp;save();render();smithBind()};$('closeBtn').onclick=closePanel}smithBind()}
function charPanel(){const st=stats();showPanel(`<h2>◆ RED PRIEST · ${P.seq===9?'HUNTER':P.seq===8?'PROVOKER':'PYROMANIAC'} · Seq. ${P.seq} · Lv ${P.level}</h2><small>Digestion ${Math.floor(P.digestion)}% · Madness ${Math.floor(P.madness)}%</small><div class="grid">
 ${[['⚔ Damage',st.dmg],['◎ Crit',st.crit+'%'],['♥ Nyawa',P.maxhp],['🛡 Armor',st.armor],['✦ Resist',st.resist+'%'],['⚡ Haste',st.haste+'%'],['➤ Gerak','+'+st.speed+'%'],['☠ Kill',S.kills]].map(([k,v])=>`<div class="item"><b>${k}</b><small>${v}</small></div>`).join('')}</div>
 <h3>Pasif</h3><small>${Object.entries(P.passives).map(([k,v])=>k+' Lv'+v).join(' · ')||'naik level untuk memilih'}</small><div class="row"><button id="closeBtn" class="ghost">✕ Tutup</button></div>`);$('closeBtn').onclick=closePanel}
function advancePanel(){const next=P.seq===9?{seq:8,name:'PROVOKER',icon:'📣',gain:'📣 Provoke terbuka · +crit'}:P.seq===8?{seq:7,name:'PYROMANIAC',icon:'🔥',gain:'🔥 Fire Raven + Fire Wall terbuka · +damage api'}:null;if(!next||P.digestion<100)return;
 showPanel(`<h2>${next.icon} SEQUENCE ${next.seq} · ${next.name}</h2><small>Digestion penuh. Naik Sequence?</small><div class="choices"><button class="choice" id="advBtn"><span>${next.icon}</span><b>Naik</b><br>${next.gain} · madness reset</button><button class="choice" id="advNo"><span>✕</span><b>Nanti</b></button></div>`);
 $('advBtn').onclick=()=>{P.seq=next.seq;P.digestion=0;P.madness=0;if(next.seq===8){P.passives.kritis=(P.passives.kritis||0)+1}else{P.passives.kuat=(P.passives.kuat||0)+2}refreshMax();P.hp=P.maxhp;P.mp=P.maxmp;closePanel();toast(next.icon+' Sequence '+next.seq+' · '+next.name);save()};$('advNo').onclick=closePanel}
function levelPanel(){const opts=[['kuat','⚔','Latihan Hunter','+6 Damage'],['nyawa','♥','Fisik Hunter','+35 Nyawa'],['kritis','👁','Hunter Senses','+6% Crit'],['cepat','📣','Provokasi','+10% Haste'],['baja','🛡','Baja Tudor','+8 Armor']].sort(()=>Math.random()-.5).slice(0,3);
 showPanel(`<h2>◆ LEVEL ${P.level}</h2><small>Pilih satu pasif</small><div class="choices">${opts.map(o=>`<button class="choice" data-k="${o[0]}"><span>${o[1]}</span><b>${o[2]}</b><br>${o[3]}</button>`).join('')}</div>`);
 document.querySelectorAll('.choice').forEach(b=>b.onclick=()=>{P.passives[b.dataset.k]=(P.passives[b.dataset.k]||0)+1;refreshMax();closePanel();save()})}
// ---------- Projection / render ----------
const TW=64,TH=32;function iso(x,y){return{x:(x-y)*TW/2,y:(x+y)*TH/2}}
function cam(){const p=iso(P.x,P.y);return{x:W/2-p.x,y:H/2-p.y+30}}
function screenToWorld(sx,sy){const c=cam(),ix=sx-c.x,iy=sy-c.y;return{x:(ix/(TW/2)+iy/(TH/2))/2,y:(iy/(TH/2)-ix/(TW/2))/2}}
function drawTile(x,y,c){const p=iso(x,y),a=cam();ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(p.x+a.x,p.y+a.y-TH/2);ctx.lineTo(p.x+a.x+TW/2,p.y+a.y);ctx.lineTo(p.x+a.x,p.y+a.y+TH/2);ctx.lineTo(p.x+a.x-TW/2,p.y+a.y);ctx.closePath();ctx.fill()}
function drawChar(x,y,color,scale=1,icon='',flash=false,boss=false){const p=iso(x,y),a=cam(),sx=p.x+a.x,sy=p.y+a.y,bob=Math.sin(S.time*7+x)*2*scale;
 ctx.fillStyle='rgba(0,0,0,.42)';ctx.beginPath();ctx.ellipse(sx,sy+4,18*scale,7*scale,0,0,7);ctx.fill();
 ctx.fillStyle=flash?'#fff':color;ctx.beginPath();ctx.moveTo(sx,sy-48*scale+bob);ctx.lineTo(sx+17*scale,sy-8*scale);ctx.lineTo(sx+8*scale,sy+3);ctx.lineTo(sx-10*scale,sy+3);ctx.lineTo(sx-18*scale,sy-10*scale);ctx.closePath();ctx.fill();
 ctx.fillStyle='#f2c99a';ctx.beginPath();ctx.arc(sx,sy-50*scale+bob,10*scale,0,7);ctx.fill();ctx.fillStyle=flash?'#fff':color;ctx.beginPath();ctx.arc(sx,sy-54*scale+bob,12*scale,Math.PI,0);ctx.fill();ctx.strokeStyle='#dfe6ff';ctx.lineWidth=3*scale;ctx.beginPath();ctx.moveTo(sx+14*scale,sy-30*scale+bob);ctx.lineTo(sx+27*scale,sy-48*scale+bob);ctx.stroke();ctx.fillStyle='#8a93c8';ctx.beginPath();ctx.ellipse(sx-16*scale,sy-26*scale+bob,8*scale,12*scale,0,0,7);ctx.fill();
 ctx.fillStyle='#ffc45e';ctx.beginPath();ctx.arc(sx+15*scale,sy-28*scale+bob,5*scale,0,7);ctx.fill();
 if(icon){ctx.font=`${boss?26:15}px system-ui`;ctx.textAlign='center';ctx.fillText(icon,sx,sy-66*scale+bob)}}
function drawGate(x,y,kind){const p=iso(x,y),a=cam(),sx=p.x+a.x,sy=p.y+a.y;if(sx<-90||sx>W+90||sy<-110||sy>H+90)return;
 const col=kind==='masuk'?'#ffc45e':kind==='keluar'?'#7dffd4':'#ff5a4e',icon=kind==='masuk'?'➤':kind==='keluar'?'⌂':'♛',label=kind==='masuk'?'MASUK':kind==='keluar'?'KELUAR':'BOSS';
 const pulse=.75+.25*Math.sin(S.time*3);
 // berkas cahaya bersumber dari gerbang
 const grad=ctx.createLinearGradient(sx,sy-86,sx,sy);grad.addColorStop(0,'rgba(255,255,255,0)');grad.addColorStop(1,col);ctx.globalAlpha=.20*pulse;ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(sx-16,sy);ctx.lineTo(sx,sy-86);ctx.lineTo(sx+16,sy);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
 // dua pilar + ambang
 ctx.fillStyle='#6b4a34';ctx.fillRect(sx-38,sy-62,14,62);ctx.fillRect(sx+24,sy-62,14,62);ctx.fillRect(sx-42,sy-72,84,12);ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(sx-38,sy-40,14,4);ctx.fillRect(sx+24,sy-40,14,4);
 ctx.fillStyle=col;ctx.globalAlpha=.95;ctx.fillRect(sx-42,sy-72,84,4);ctx.fillRect(sx-38,sy-62,4,62);ctx.fillRect(sx+34,sy-62,4,62);ctx.globalAlpha=1;
 // cincin lantai + panah lantai
 ctx.strokeStyle=col;ctx.lineWidth=3;ctx.globalAlpha=.85;ctx.beginPath();ctx.ellipse(sx,sy+4,34,14,0,0,7);ctx.stroke();ctx.globalAlpha=1;
 ctx.fillStyle=col;ctx.beginPath();const dir=kind==='masuk'?1:-1;ctx.moveTo(sx+dir*22,sy+4);ctx.lineTo(sx+dir*6,sy-3);ctx.lineTo(sx+dir*6,sy+11);ctx.closePath();ctx.fill();
 // label pill ikon+nama pendek
 ctx.font='900 12px system-ui';const tw=ctx.measureText(icon+' '+label).width+18;ctx.fillStyle='rgba(20,10,8,.82)';ctx.beginPath();ctx.roundRect(sx-tw/2,sy-100,tw,22,11);ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=col;ctx.textAlign='center';ctx.fillText(icon+' '+label,sx,sy-85)}
function drawPathChevrons(){if(nav.path.length<2)return;const a=cam();
 for(let i=1;i<nav.path.length;i++){const A=nav.path[i-1],B=nav.path[i],len=Math.hypot(B.x-A.x,B.y-A.y),steps=Math.max(1,Math.floor(len/2.2));
  for(let j=1;j<=steps;j++){const t=j/(steps+1),x=A.x+(B.x-A.x)*t,y=A.y+(B.y-A.y)*t;if(solid(x,y))continue;const p=iso(x,y),sx=p.x+a.x,sy=p.y+a.y;if(sx<-30||sx>W+30||sy<-30||sy>H+30)continue;
   const q=iso(B.x,B.y),ang=Math.atan2((q.y+a.y)-sy,(q.x+a.x)-sx);ctx.save();ctx.translate(sx,sy);ctx.rotate(ang);ctx.globalAlpha=.55+.3*Math.sin(S.time*3-(i*3+j));ctx.fillStyle=S.zone==='town'?'#ffc45e':'#ffb03d';ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-6,-7);ctx.lineTo(-2,0);ctx.lineTo(-6,7);ctx.closePath();ctx.fill();ctx.restore();ctx.globalAlpha=1}}}
function drawEdgeArrows(){const a=cam();const targets=[];
 if(S.zone==='town'&&nav.entry)targets.push({p:nav.entry,icon:'➤',label:'MASUK',col:'#ffc45e'});
 if(S.zone==='dungeon'){if(nav.exit)targets.push({p:nav.exit,icon:'⌂',label:'KELUAR',col:'#7dffd4'});const boss=enemies.find(e=>e.boss&&!e.dead);if(boss)targets.push({p:boss,icon:'♛',label:'BOSS',col:'#ff5a4e'});else if(nav.boss&&S.bossDead)targets.push({p:nav.exit,icon:'⌂',label:'KELUAR',col:'#7dffd4'})}
 const seen=new Set();
 for(const t of targets){if(!t.p||seen.has(t.label))continue;seen.add(t.label);const p=iso(t.p.x,t.p.y),sx=p.x+a.x,sy=p.y+a.y;
  if(sx>70&&sx<W-70&&sy>80&&sy<H-70)continue; // sudah terlihat: gerbangnya sendiri yang bicara
  const cx=clamp(sx,64,W-64),cy=clamp(sy,96,H-84),ang=Math.atan2(sy-H/2,sx-W/2),d=Math.max(1,Math.round(dist(P,t.p)));
  ctx.save();ctx.translate(cx,cy);ctx.fillStyle='rgba(20,10,8,.85)';ctx.beginPath();ctx.roundRect(-52,-15,104,30,15);ctx.fill();ctx.strokeStyle=t.col;ctx.lineWidth=2;ctx.stroke();
  ctx.rotate(ang);ctx.fillStyle=t.col;ctx.beginPath();ctx.moveTo(-34,0);ctx.lineTo(-46,-7);ctx.lineTo(-46,7);ctx.closePath();ctx.fill();ctx.rotate(-ang);
  ctx.font='900 12px system-ui';ctx.textAlign='center';ctx.fillStyle=t.col;ctx.fillText(t.icon+' '+t.label+' '+d+'m',8,4);ctx.restore()}}
function render(){ctx.fillStyle=S.zone==='town'?'#241612':'#170f0d';ctx.fillRect(0,0,W,H);const a=cam();ctx.save();if(S.shake>0)ctx.translate(rnd(-4,4),rnd(-3,3));
 for(let y=0;y<mapH;y++)for(let x=0;x<mapW;x++){const p=iso(x,y);if(p.x+a.x<-80||p.x+a.x>W+80||p.y+a.y<-80||p.y+a.y>H+80)continue;const wall=walls.has(key(x,y));
  drawTile(x,y,wall?(S.zone==='town'?'#4a3226':'#3d2c26'):((x+y)%2?(S.zone==='town'?'#4d3828':'#2e211c'):(S.zone==='town'?'#443024':'#281b17')));
  if(wall){const sx=p.x+a.x,sy=p.y+a.y;ctx.fillStyle=S.zone==='town'?'#6b4a34':'#574036';ctx.fillRect(sx-18,sy-22,36,22);ctx.fillStyle='rgba(255,150,80,.18)';ctx.fillRect(sx-18,sy-22,36,4)}}
 drawPathChevrons();
 if(S.zone==='town'&&nav.entry)drawGate(nav.entry.x,nav.entry.y,'masuk');
 if(S.zone==='dungeon'&&nav.exit)drawGate(nav.exit.x,nav.exit.y,'keluar');
 if(S.zone==='dungeon'&&nav.boss&&!S.bossDead)drawGate(nav.boss.x,nav.boss.y-1.9,'boss');
 // NPC markers
 const marks=S.zone==='town'?[{x:6,y:5,i:'⛺',n:'Perkemahan'},{x:13,y:5,i:'🌿',n:'Penjual Bahan'},{x:10,y:13,i:'⚗',n:'Apoteker'}]:[];
 for(const m of marks){const p=iso(m.x,m.y);ctx.font='28px system-ui';ctx.textAlign='center';ctx.fillText(m.i,p.x+a.x,p.y+a.y-18);ctx.font='700 11px system-ui';ctx.fillStyle='#f4ead2';ctx.fillText(m.n,p.x+a.x,p.y+a.y+16)}
 for(const d of decor){const p=iso(d.x,d.y),sx=p.x+a.x,sy=p.y+a.y;if(sx<-40||sx>W+40||sy<-40||sy>H+40)continue;ctx.font='20px system-ui';ctx.textAlign='center';ctx.globalAlpha=.85;ctx.fillText(d.t==='fire'?'🔥':d.t==='tent'?'⛺':d.t==='banner'?'🚩':d.t==='altar'?'🕯':d.t==='rubble'?'🧱':d.t==='bone'?'🦴':d.t==='grass'?'🌿':'🪨',sx,sy);ctx.globalAlpha=1}
 for(const t of telegraphs){const p=iso(t.x,t.y);ctx.strokeStyle='#ff5a4e';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(p.x+a.x,p.y+a.y,t.r*34,t.r*17,0,0,7);ctx.stroke();ctx.fillStyle='rgba(255,70,50,.16)';ctx.fill()}
 for(const d of drops){const p=iso(d.x,d.y),bob=Math.sin(S.time*5+d.x)*3;ctx.font='24px system-ui';ctx.textAlign='center';ctx.fillText(d.gem?d.gem.icon:d.item.icon,p.x+a.x,p.y+a.y-12+bob);
  ctx.font='800 10px system-ui';ctx.fillStyle=d.gem?'#7dffd4':({normal:'#eee',magic:'#7db4ff',rare:'#ffe36e',unique:'#ff9a3d'}[d.item.rarity]);ctx.fillText(d.gem?'PERMATA':d.item.rarity.toUpperCase(),p.x+a.x,p.y+a.y+8)}
 for(const f of fires){const p=iso(f.x,f.y);ctx.font='30px system-ui';ctx.textAlign='center';ctx.globalAlpha=.92;ctx.fillText('🔥',p.x+a.x,p.y+a.y-8+Math.sin(S.time*9+f.x)*2);ctx.globalAlpha=1}
 for(const tr of traps){const p=iso(tr.x,tr.y);ctx.font='22px system-ui';ctx.textAlign='center';ctx.fillText('🎯',p.x+a.x,p.y+a.y)}
 const sorted=[...enemies.filter(e=>!e.dead).map(e=>({y:e.x+e.y,e})),{y:P.x+P.y,player:true}].sort((m,n)=>m.y-n.y);
 for(const s of sorted){if(s.player){drawChar(P.x,P.y,'#a83226',1.12,'',P.invuln>0&&Math.floor(S.time*16)%2===0);
   const p=iso(P.x,P.y);ctx.strokeStyle='rgba(255,196,94,.75)';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p.x+a.x,p.y+a.y+4,24,9,0,0,7);ctx.stroke();
   if(P.shield>0){ctx.strokeStyle='rgba(255,176,61,.7)';ctx.beginPath();ctx.arc(p.x+a.x,p.y+a.y-28,38,0,7);ctx.stroke()}}
  else{const e=s.e;drawChar(e.x,e.y,e.c,e.boss?1.75:e.elite?1.28:1,e.elite?e.icon:'',e.flash>0,e.boss);
   const p=iso(e.x,e.y),w=e.boss?90:42;ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(p.x+a.x-w/2,p.y+a.y-(e.boss?112:76),w,5);ctx.fillStyle=e.elite?'#ffc45e':'#ff6b5e';ctx.fillRect(p.x+a.x-w/2,p.y+a.y-(e.boss?112:76),w*clamp(e.hp/e.maxhp,0,1),5);
   if(P.vision>0){ctx.strokeStyle='rgba(255,233,176,.85)';ctx.beginPath();ctx.arc(p.x+a.x,p.y+a.y-30,34,0,7);ctx.stroke()}if(e.elite){ctx.font='800 10px system-ui';ctx.textAlign='center';ctx.fillStyle='#ffe36e';ctx.fillText(e.n+(e.af?' · '+e.af:''),p.x+a.x,p.y+a.y-(e.boss?118:82))}}}
 for(const pr of projectiles){const p=iso(pr.x,pr.y);ctx.fillStyle=pr.fire?'#ff8a3d':pr.friendly?'#ffe9b0':'#ff6b5e';ctx.beginPath();ctx.arc(p.x+a.x,p.y+a.y-28,7,0,7);ctx.fill()}
 for(const pt of particles){const p=iso(pt.x,pt.y);ctx.globalAlpha=1-pt.t/pt.life;ctx.fillStyle=pt.c;ctx.fillRect(p.x+a.x-3,p.y+a.y-28,6,6);ctx.globalAlpha=1}
 ctx.font='900 16px system-ui';ctx.textAlign='center';for(const f of floaters){const p=iso(f.x,f.y);ctx.globalAlpha=1-f.t/.9;ctx.fillStyle=f.c;ctx.fillText(f.text,p.x+a.x,p.y+a.y-58-f.t*34);ctx.globalAlpha=1}
 ctx.restore();
 // smoke Tudor
 ctx.fillStyle='rgba(255,170,110,.035)';for(let i=0;i<5;i++){const fx=((S.time*14+i*173)%(W+320))-160,fy=H*(.18+.11*i)+Math.sin(S.time*.4+i)*16;ctx.beginPath();ctx.ellipse(fx,fy,190,34,0,0,7);ctx.fill()}
 // vignette
 const g=ctx.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,H*.85);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.5)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 drawEdgeArrows();drawMinimap();updateHUD()}
function drawMinimap(){const m=$('minimap'),c=m.getContext('2d');c.clearRect(0,0,112,84);const sx=112/mapW,sy=84/mapH;for(let y=0;y<mapH;y++)for(let x=0;x<mapW;x++)if(!walls.has(key(x,y))){c.fillStyle='rgba(255,190,140,.35)';c.fillRect(x*sx,y*sy,sx,sy)}
 // jalur masuk→boss
 if(nav.path.length>1){c.strokeStyle='rgba(255,176,61,.65)';c.lineWidth=2;c.beginPath();nav.path.forEach((p,i)=>i?c.lineTo(p.x*sx,p.y*sy):c.moveTo(p.x*sx,p.y*sy));c.stroke()}
 const tri=(x,y,col)=>{c.fillStyle=col;c.beginPath();c.moveTo(x+6,y);c.lineTo(x-4,y-5);c.lineTo(x-4,y+5);c.closePath();c.fill();c.strokeStyle='#160d0b';c.lineWidth=1;c.stroke()};
 const sq=(x,y,col)=>{c.fillStyle=col;c.fillRect(x-5,y-5,10,10);c.strokeStyle='#160d0b';c.strokeRect(x-5,y-5,10,10)};
 const dia=(x,y,col)=>{c.fillStyle=col;c.beginPath();c.moveTo(x,y-7);c.lineTo(x+6,y);c.lineTo(x,y+7);c.lineTo(x-6,y);c.closePath();c.fill();c.strokeStyle='#160d0b';c.stroke()};
 if(S.zone==='town'&&nav.entry)tri(nav.entry.x*sx,nav.entry.y*sy,'#ffc45e');
 if(S.zone==='dungeon'&&nav.exit)sq(nav.exit.x*sx,nav.exit.y*sy,'#7dffd4');
 const boss=enemies.find(e=>e.boss&&!e.dead);if(boss)dia(boss.x*sx,boss.y*sy,'#ff5a4e');
 c.fillStyle='#fff';c.beginPath();c.arc(P.x*sx,P.y*sy,4,0,7);c.fill();c.strokeStyle='#ffc45e';c.lineWidth=2;c.stroke();}
function updateHUD(){$('gold').textContent='✦ '+S.gold;$('lvl').textContent='Seq.'+P.seq+' Lv'+P.level+' · 🧠'+Math.floor(P.madness)+'%';$('hpfill').style.height=clamp(P.hp/P.maxhp*100,0,100)+'%';$('mpfill').style.height=clamp(P.mp/P.maxmp*100,0,100)+'%';
 $('hptext').textContent=Math.ceil(P.hp);$('mptext').textContent=Math.floor(P.mp);$('xpfill').style.width=(P.xp/P.xpNext*100)+'%';$('potions').textContent=S.potions;
 document.querySelectorAll('#actions button').forEach(b=>{const a=b.dataset.act;if(a.startsWith('skill')){const cd=P.cds[a];const lock=a==='skill3'&&P.seq>8?'🔒8':a==='skill4'&&P.seq>7?'🔒7':'';b.querySelector('i').textContent=lock||(cd>0?cd.toFixed(0):'');b.style.opacity=lock?.38:cd>0?.45:1}});
 const t=interactTarget(),ib=$('interactBtn');ib.classList.toggle('hidden',!t);if(t)ib.textContent=t.label;
 const boss=enemies.find(e=>e.boss&&!e.dead);if(boss&&dist(P,boss)<9){$('bossbar').classList.remove('hidden');$('bossfill').style.width=clamp(boss.hp/boss.maxhp*100,0,100)+'%'}else if(!boss)$('bossbar').classList.add('hidden')}
// ---------- Update ----------
function moveEntity(e,dx,dy,dt){const nx=e.x+dx*dt,ny=e.y+dy*dt;if(!solid(nx,e.y))e.x=nx;if(!solid(e.x,ny))e.y=ny}
function update(dt){if(!S.started||S.portrait)return;S.time+=dt;if(S.hitstop>0){S.hitstop-=dt;return}S.shake=Math.max(0,S.shake-dt);
 P.atkCd=Math.max(0,P.atkCd-dt);P.invuln=Math.max(0,P.invuln-dt);for(const k in P.cds)P.cds[k]=Math.max(0,P.cds[k]-dt);P.mp=clamp(P.mp+dt*4.5,0,P.maxmp);P.madness=clamp(P.madness-dt*(S.zone==='town'?4:1.1),0,100);P.vision=Math.max(0,P.vision-dt);P.hp=clamp(P.hp+dt*.7,0,P.maxhp);
 let mx=(keys.d?1:0)-(keys.a?1:0),my=(keys.s?1:0)-(keys.w?1:0);
 if(joy.x||joy.y){mx=joy.x+joy.y;my=joy.y-joy.x} // screen joystick -> iso world
 const m=Math.hypot(mx,my);if(m>.1){mx/=m;my/=m;P.face={x:mx,y:my};const sp=4.3*(1+stats().speed/100);moveEntity(P,mx*sp,my*sp,dt)}
 if(S.zone==='town'&&P.x>18.2&&Math.abs(P.y-9)<1.6)buildDungeon();
 for(const e of enemies){if(e.dead)continue;if(e.burn>0){e.burn-=dt;e.hp-=dt*14;if(e.hp<=0){killEnemy(e);continue}}e.flash=Math.max(0,e.flash-dt);e.cd-=dt;const d=dist(P,e);
  if(d<9&&d>(e.ranged?3.4:.85)){moveEntity(e,(P.x-e.x)/d*e.sp,(P.y-e.y)/d*e.sp,dt)}
  e.weak=Math.max(0,(e.weak||0)-dt);e.provoked=Math.max(0,(e.provoked||0)-dt);if(e.ranged&&d<6&&e.cd<=0){e.cd=2.2;projectiles.push({x:e.x,y:e.y,vx:(P.x-e.x)/d*4.2,vy:(P.y-e.y)/d*4.2,dmg:e.dmg*(e.weak>0?.6:1),t:0})}
  else if(!e.ranged&&d<1.05&&e.cd<=0){e.cd=e.boss?1.1:1.35;damagePlayer(e.dmg*(e.weak>0?.6:1))}
  if(e.boss){e.phase=e.hp<e.maxhp*.5?2:1;e.special-=dt;if(e.special<=0&&d<8){e.special=e.phase===2?3.2:4.5;telegraphs.push({x:P.x,y:P.y,r:e.phase===2?2.3:1.8,t:0,dur:1.05,dmg:34});toast('♛ Tebasan aula — menjauh!')}}}
 enemies=enemies.filter(e=>!e.dead);
 for(const pr of projectiles){pr.t+=dt;pr.x+=pr.vx*dt;pr.y+=pr.vy*dt;if(pr.friendly){const e=enemies.find(en=>!en.dead&&dist(en,pr)<.65);if(e){hurtEnemy(e,pr.mult,.12);if(pr.fire&&!e.dead)e.burn=3;pr.t=9}}else if(dist(P,pr)<.55){damagePlayer(pr.dmg);pr.t=9}if(solid(pr.x,pr.y))pr.t=9}projectiles=projectiles.filter(p=>p.t<3);
 for(const f of fires){f.t+=dt;enemies.filter(e=>!e.dead&&dist(e,f)<1.1).forEach(e=>{e.hp-=dt*20;e.burn=Math.max(e.burn||0,1);if(e.hp<=0)killEnemy(e)})}fires=fires.filter(f=>f.t<3.2);enemies=enemies.filter(e=>!e.dead);
 for(const tr of traps){tr.t+=dt;const e=enemies.find(en=>!en.dead&&dist(en,tr)<.75);if(e){tr.t=99;hurtEnemy(e,1.5,.3);if(!e.dead){e.cd=Math.max(e.cd,1.8);floater(e.x,e.y-.8,'🎯','#ffe9b0')}}}traps=traps.filter(t=>t.t<20);
 for(const t of telegraphs){t.t+=dt;if(t.t>=t.dur&&!t.done){t.done=true;burst(t.x,t.y,'#ff8a4e',34);S.shake=.3;if(dist(P,t)<t.r)damagePlayer(t.dmg)}}telegraphs=telegraphs.filter(t=>t.t<t.dur+.15);
 for(const p of particles){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt}particles=particles.filter(p=>p.t<p.life);
 for(const f of floaters)f.t+=dt;floaters=floaters.filter(f=>f.t<.9)}
let last=performance.now();function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;update(dt);render();requestAnimationFrame(loop)}
// ---------- Save ----------
function save(){try{localStorage.setItem('abu-lentera-v3',JSON.stringify({gold:S.gold,potions:S.potions,kills:S.kills,level:P.level,xp:P.xp,xpNext:P.xpNext,seq:P.seq,digestion:P.digestion,madness:P.madness,passives:P.passives,equip,bag,stash}))}catch(e){}}
function load(){try{const d=JSON.parse(localStorage.getItem('abu-lentera-v3')||localStorage.getItem('abu-lentera-v2')||localStorage.getItem('abu-lentera-v1'));if(!d)return;Object.assign(S,{gold:d.gold??40,potions:d.potions??3,kills:d.kills||0});Object.assign(P,{level:d.level||1,xp:d.xp||0,xpNext:d.xpNext||60,seq:d.seq||9,digestion:d.digestion||0,madness:d.madness||0,passives:d.passives||{}});equip=d.equip||equip;bag=d.bag||[];stash=d.stash||[]}catch(e){}}
load();refreshMax();P.hp=P.maxhp;P.mp=P.maxmp;buildTown();
function checkOrientation(){const portrait=innerHeight>innerWidth;S.portrait=portrait;$('rotateGate').classList.toggle('hidden',!portrait);if(portrait){joy.x=joy.y=0;joy.id=null}}
addEventListener('resize',checkOrientation);addEventListener('orientationchange',()=>setTimeout(checkOrientation,80));checkOrientation();
$('startBtn').onclick=async()=>{try{if(document.documentElement.requestFullscreen&&matchMedia('(pointer:coarse)').matches)await document.documentElement.requestFullscreen()}catch(e){}try{await screen.orientation?.lock?.('landscape')}catch(e){}$('title').style.display='none';S.started=true;checkOrientation();toast('⛺ Perkemahan · Reruntuhan Tudor di timur')};
window.__abu={P,S,joy,get nav(){return nav},interact,get enemies(){return enemies},get fires(){return fires},get traps(){return traps},buildDungeon,buildTown,gainXP,skill};requestAnimationFrame(loop);
if(typeof module!=='undefined')module.exports={rollItem,itemPower,SLOTS,AFFIX};

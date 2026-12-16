'use strict';
let data=null,selected='core',filter='all',hapticsOn=true,tickBase=0,tickAt=Date.now();
const $=id=>document.getElementById(id);
const dev=new URLSearchParams(location.search).get('dev')==='1';
function buzz(ms){if(hapticsOn&&navigator.vibrate)navigator.vibrate(ms)}
function toast(msg){$('toast').textContent=msg}
async function api(path,opts={}){
 const r=await fetch(path,{credentials:'same-origin',headers:{'content-type':'application/json'},...opts});
 const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j;
}
async function load(){
 data=await api('/api/state');
 if(data.idleEarned>0)toast(`Welcome back: rig ticked +${data.idleEarned} soft credits while away.`);
 render();
 fetch('/api/metrics',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'pageview'})}).catch(()=>{});
}
async function act(body,after){
 try{
  const r=await api('/api/action',{method:'POST',body:JSON.stringify(dev?{...body,dev:true}:body)});
  data={...data,...r};buzz(15);render();
  if(after)after();
 }catch(e){toast(e.message);buzz([30,40,30])}
}
function neighbors(i){const x=i%4,y=Math.floor(i/4),out=[];for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx>=0&&nx<4&&ny>=0&&ny<3)out.push(ny*4+nx)}return out}
function previewText(){
 const m=data.modules[selected],s=data.state;
 let synergyNote='';
 const empties=s.grid.map((g,i)=>g?null:i).filter(i=>i!==null);
 const helps=empties.some(i=>
  (selected==='core'&&neighbors(i).some(j=>s.grid[j]==='cooler'))||
  (selected==='cooler'&&neighbors(i).some(j=>s.grid[j]==='core'))||
  (selected==='signal'&&neighbors(i).some(j=>s.grid[j]==='psu'))||
  (selected==='psu'&&neighbors(i).some(j=>s.grid[j]==='signal')));
 if(helps)synergyNote=' A highlighted bay completes a synergy.';
 return `${m.icon} ${m.name} · ${m.cost} credits · +${m.power} raw · ${m.heat>=0?'+':''}${m.heat} heat. ${m.desc}${synergyNote} Tap a highlighted empty bay to install; tap an installed module to remove it.`;
}
function synergyBays(){
 const s=data.state,out=new Set();
 s.grid.forEach((g,i)=>{if(g)return;
  if((selected==='core'&&neighbors(i).some(j=>s.grid[j]==='cooler'))||
     (selected==='cooler'&&neighbors(i).some(j=>s.grid[j]==='core'))||
     (selected==='signal'&&neighbors(i).some(j=>s.grid[j]==='psu'))||
     (selected==='psu'&&neighbors(i).some(j=>s.grid[j]==='signal')))out.add(i)});
 return out;
}
function switchTab(tab){
 document.querySelectorAll('.tabpage').forEach(p=>p.hidden=p.id!=='tab-'+tab);
 document.querySelectorAll('#bottomnav button').forEach(b=>b.classList.toggle('selected',b.dataset.tab===tab));
 window.scrollTo({top:0,behavior:'smooth'});
}
function render(){
 const s=data.state,st=data.stats;
 tickBase=st.effective;tickAt=Date.now();
 $('power').textContent=st.effective;
 $('thermal').textContent=`${st.state} · raw ${st.raw} · synergy +${st.synergy} · wear ×${st.wearFactor}`;
 $('heat').textContent=st.heat+'°';
 $('heatbar').style.width=Math.min(100,st.heat)+'%';
 $('credits').textContent=Math.floor(s.credits);
 $('idle').textContent=`+${st.idleCreditsPerHour}/hr idle · spent ${s.spent}`;
 const pendingSum=s.pending.filter(p=>p.status==='pending').reduce((a,p)=>a+p.amount,0);
 $('pendingAmt').textContent='$'+pendingSum.toFixed(2);
 $('cashableAmt').textContent='$'+s.cashable.toFixed(2);
 $('wearlabel').textContent=`wear ${s.wear}% · power ×${st.wearFactor}`;
 $('tank').textContent=s.idleTankFull?'Idle tank full (10h cap) — settle or tune something.':
  `Idle accrual caps at ${st.idleCapHours}h. No penalty for coming back late.`;
 $('synergyhint').textContent=st.links.length?
  'Active synergies: '+st.links.map(l=>`${l.label} +${l.bonus}`).join(' · '):
  'No synergy yet: put a Core beside a Fan Wall, or a Signal Booster beside a Power Cell.';
 $('preview').textContent=previewText();
 document.body.dataset.cosmetic=s.cosmeticEquipped||'';

 // Primary CTA: one clear next action
 const cta=$('cta');
 if(s.counters.installs===0){
  selected='core';
  cta.textContent='⬢ Place your first Core — tap a highlighted empty bay';
  cta.onclick=()=>switchTab('rig');
 }else if(s.counters.contracts===0){
  cta.textContent='⌁ Run your first mock contract — see pending vs cashable';
  cta.onclick=()=>switchTab('contracts');
 }else if(s.counters.settles===0){
  cta.textContent='▦ Settle today — claim your community-pot receipt';
  cta.onclick=()=>switchTab('pot');
 }else{
  const q=data.quests.find(q=>q.done&&!q.claimed);
  cta.textContent=q?`✣ Claim quest: ${q.name} (+${q.reward} credits)`:'⬢ Tune the rig — heat, synergy, wear';
  cta.onclick=()=>switchTab('rig');
 }

 $('palette').innerHTML=Object.entries(data.modules).map(([k,m])=>
  `<button class="${selected===k?'selected':''}" data-mod="${k}" aria-pressed="${selected===k}">${m.icon} ${m.name} · ${m.cost}</button>`).join('');
 document.querySelectorAll('[data-mod]').forEach(b=>b.onclick=()=>{selected=b.dataset.mod;render()});

 const linked=new Set();st.links.forEach(l=>{linked.add(l.from);linked.add(l.to)});
 const good=synergyBays();
 $('grid').innerHTML=s.grid.map((m,i)=>m?
  `<button class="bay ${linked.has(i)?'linked':''}" data-bay="${i}" aria-label="Bay ${i+1} ${data.modules[m].name}, tap to remove"><b>${data.modules[m].icon}</b>${data.modules[m].name}<small>${linked.has(i)?'synergy linked':'tap to remove'}</small></button>`:
  `<button class="bay empty ${good.has(i)?'good':''}" data-bay="${i}" aria-label="Empty bay ${i+1}, tap to install ${data.modules[selected].name}">Empty bay ${i+1}${good.has(i)?'<small>synergy here</small>':''}</button>`).join('');
 document.querySelectorAll('[data-bay]').forEach(b=>b.onclick=()=>{
  const i=+b.dataset.bay;
  act(s.grid[i]?{type:'remove',index:i}:{type:'install',index:i,module:selected});
 });

 $('profiles').innerHTML=Object.entries(data.profiles).map(([k,p])=>
  `<button data-profile="${k}" class="${s.profile===k?'selected':''}" aria-pressed="${s.profile===k}">${p.label}</button>`).join('');
 document.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>act({type:'profile',profile:b.dataset.profile}));
 $('profiledesc').textContent=data.profiles[s.profile].desc+` Wear +${data.profiles[s.profile].wearPerDay}/settle.`;
 $('repair').textContent=`Repair wear · ${st.repairCost} credits`;
 $('repair').disabled=s.wear<=0;

 $('quests').innerHTML=data.quests.map(q=>
  `<div class="ledgerrow"><span>${q.claimed?'✓':q.done?'●':'○'} ${q.name}<br><small>${q.desc}</small></span>
   ${q.done&&!q.claimed?`<button data-quest="${q.id}">Claim +${q.reward}</button>`:`<b>+${q.reward}</b>`}</div>`).join('');
 document.querySelectorAll('[data-quest]').forEach(b=>b.onclick=()=>act({type:'quest',quest:b.dataset.quest}));

 $('shop').innerHTML=data.cosmetics.map(c=>{
  const owned=s.cosmeticsOwned.includes(c.id),eq=s.cosmeticEquipped===c.id;
  return `<div class="ledgerrow"><span>${c.name}<br><small>${c.desc}</small></span>
   <button data-cosmetic="${c.id}">${eq?'Equipped':owned?'Equip':c.cost+' credits'}</button></div>`}).join('');
 document.querySelectorAll('[data-cosmetic]').forEach(b=>b.onclick=()=>act({type:'buy-cosmetic',cosmetic:b.dataset.cosmetic}));
 $('spendearned').textContent=`Spent ${s.spent} soft credits total · mock earned $${s.earnedMock.toFixed(2)} · cashable $${s.cashable.toFixed(2)}. Separate totals, never blurred.`;

 $('contracts').innerHTML=data.contracts.map(c=>{
  const used=(s.contractDay.counts[c.id]||0),left=c.dailyCap-used;
  const you=(c.gross*.4).toFixed(2),pot=(c.gross*.2).toFixed(2);
  return `<div class="contract"><div><b>${c.name}</b><br><small>${c.blurb}</small><br>
   <small>$${c.gross.toFixed(2)} gross → <b>$${you} pending to you</b> + $${pot} community pot · ${c.holdDays}d hold · ${left}/${c.dailyCap} left today</small></div>
   <button data-contract="${c.id}" ${left<=0?'disabled':''}>${left<=0?'Cap reached':'Run mock'}</button></div>`}).join('');
 document.querySelectorAll('[data-contract]').forEach(b=>b.onclick=()=>
  act({type:'contract',contract:b.dataset.contract},()=>toast('Pending created. Check the Pot tab for its clear date.')));

 $('pot').textContent=`Day ${s.epoch} simulated community pool: $${s.potGross.toFixed(2)}. Your share scales with Effective Power (sqrt diminishing returns, so whales cannot dominate).`;
 const settledToday=s.lastSettleDate===new Date(Date.now()+(s.simOffsetDays||0)*864e5).toISOString().slice(0,10);
 $('settleinfo').textContent=settledToday?
  'Settled today. Next settle after UTC midnight.':
  'Settle once per day. Share lands as pending with a 7-day hold, with a receipt.';
 $('settle').disabled=settledToday;

 const rows=[];
 s.pending.forEach(p=>rows.push({kind:p.status,label:p.label,amount:p.amount,
  sub:`${p.status}${p.reversalReason?' · '+p.reversalReason:''} · clears ${new Date(p.clears).toLocaleDateString()}${p.gross?` · gross $${(+p.gross).toFixed(2)}`:''}`}));
 s.receipts.forEach(r=>rows.push({kind:'receipts',label:r.label,amount:r.amount,
  sub:`${r.status} · ${new Date(r.at).toLocaleString()}`}));
 const shown=rows.filter(r=>filter==='all'||r.kind===filter);
 $('ledger').innerHTML=shown.length?shown.map(r=>
  `<div class="ledgerrow"><span>${r.label}<br><small>${r.sub}</small></span><b>${r.amount<0?'−':''}$${Math.abs(r.amount).toFixed(4)}</b></div>`).join(''):
  'Nothing here yet. Run a mock contract or settle today.';
 $('log').innerHTML=s.log.map(x=>`<li>${x}</li>`).join('');

 $('ranks').innerHTML=data.ranks.map(r=>
  `<div class="ledgerrow ${r.you?'you':''}"><span>#${r.rank} ${r.name}${r.simulated?' <small>(simulated)</small>':''}</span><b>${r.power} Power</b></div>`).join('');

 $('founder').textContent=s.founderTest?'Founder test: ON ($0)':'Founder test';
 $('devdrawer').hidden=!dev;
}
// Ticking power display (soft credits accrue server-side)
setInterval(()=>{
 if(!data)return;
 const frac=((Date.now()-tickAt)/1000)*data.stats.idleCreditsPerHour/3600;
 $('power').textContent=tickBase+' · +'+frac.toFixed(3)+' cr';
},1000);

document.querySelectorAll('#bottomnav button').forEach(b=>b.onclick=()=>{switchTab(b.dataset.tab);buzz(10)});
document.querySelectorAll('#filters button').forEach(b=>b.onclick=()=>{
 filter=b.dataset.filter;
 document.querySelectorAll('#filters button').forEach(x=>x.classList.toggle('selected',x===b));
 render();
});
$('repair').onclick=()=>act({type:'repair'});
$('settle').onclick=()=>act({type:'settle'},()=>{
 const ls=data.state.lastSettle;
 if(ls){const r=$('reveal');r.hidden=false;
  r.innerHTML=`<b>Day settled — receipt</b><br>Community pool $${(+ls.gross).toFixed(2)} · your Power ${ls.effective} · share ${(ls.share*100).toFixed(3)}%<br><span class="big">$${(+ls.amount).toFixed(4)} pending</span> · clears ${new Date(ls.clears).toLocaleDateString()} (7-day hold)`;
  buzz([20,60,20]);}
});
$('cashout').onclick=()=>act({type:'cashout'});
$('advance').onclick=()=>act({type:'advance'});
$('reverse').onclick=()=>act({type:'reverse-latest'});
$('reset').onclick=()=>act({type:'reset'});
$('founder').onclick=()=>act({type:'founder-toggle'});
$('haptics').onclick=()=>{hapticsOn=!hapticsOn;$('haptics').textContent=hapticsOn?'Haptics on':'Haptics off';$('haptics').setAttribute('aria-pressed',hapticsOn)};
$('share').onclick=async()=>{
 const s=data.state,st=data.stats;
 const text=`GRIDLOCK // SYNTH-RIGS receipt (MOCK)\nDay ${s.epoch} · Effective Power ${st.effective} · Heat ${st.heat}° ${st.state}\nCommunity pool $${s.potGross.toFixed(2)} simulated · pending $${s.pending.filter(p=>p.status==='pending').reduce((a,p)=>a+p.amount,0).toFixed(2)} · cashable $${s.cashable.toFixed(2)}\nSplit: 40% completer + 20% community pot + 25% margin + 15% reserve. Not mining. Just receipts.`;
 try{
  if(navigator.share)await navigator.share({title:'GRIDLOCK receipt (mock)',text});
  else{await navigator.clipboard.writeText(text);toast('Receipt copied to clipboard.')}
 }catch(e){/* user cancelled */}
};
load().catch(e=>toast(e.message));

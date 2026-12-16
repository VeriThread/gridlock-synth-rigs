'use strict';
const MODULES={
 core:{name:'Synth Core',power:100,heat:22,cost:40,icon:'⬢',desc:'Main compute. +18 synergy next to a Fan Wall.'},
 cooler:{name:'Fan Wall',power:0,heat:-28,cost:25,icon:'✣',desc:'Cools adjacent cores.'},
 psu:{name:'Power Cell',power:18,heat:6,cost:30,icon:'▦',desc:'Feeds Signal Boosters (+12 synergy).'},
 signal:{name:'Signal Booster',power:32,heat:10,cost:35,icon:'⌁',desc:'+12 synergy next to a Power Cell.'}
};
const CONTRACTS=[
 {id:'video',name:'Mock rewarded video',gross:0.04,holdDays:7,type:'video',dailyCap:3,blurb:'Short video, 7-day hold. Fast-lane first payout material.'},
 {id:'install',name:'Mock app install',gross:1.20,holdDays:30,type:'install',dailyCap:1,blurb:'Install + open, 30-day hold.'},
 {id:'survey',name:'Mock survey',gross:0.80,holdDays:45,type:'survey',dailyCap:2,blurb:'Survey completion, 45-day hold. Reversals happen.'},
 {id:'trial',name:'Mock trial signup',gross:4.20,holdDays:60,type:'trial',dailyCap:1,blurb:'Trial signup, 60-day hold. Biggest, slowest.'}
];
const COSMETICS=[
 {id:'amber-frame',name:'Amber Bay Frames',cost:60,desc:'Warm rack trim. Style only, zero power.'},
 {id:'cyan-glow',name:'Cyan LED Theme',cost:90,desc:'Cooler glow. Style only, zero power.'},
 {id:'receipt-gold',name:'Gold Receipt Card',cost:120,desc:'Share-card theme. Style only, zero power.'}
];
const QUESTS=[
 {id:'first-module',name:'Place a module',desc:'Install any module in an empty bay.',reward:25,check:s=>s.counters.installs>=1},
 {id:'first-contract',name:'Run a mock contract',desc:'See pending vs cashable with your own eyes.',reward:25,check:s=>s.counters.contracts>=1},
 {id:'first-settle',name:'Settle a day',desc:'Claim your community-pot share receipt.',reward:40,check:s=>s.counters.settles>=1},
 {id:'tune-profile',name:'Tune your profile',desc:'Try Eco or Overdrive and feel the tradeoff.',reward:15,check:s=>s.counters.profileChanges>=1},
 {id:'full-rack',name:'Fill 6 bays',desc:'Grow the rig to six modules.',reward:60,check:s=>s.grid.filter(Boolean).length>=6}
];
const PROFILES={
 eco:{label:'Eco',power:.82,heat:-10,wearPerDay:2,desc:'-18% power, cooler, slow wear. Best while away.'},
 balanced:{label:'Balanced',power:1,heat:0,wearPerDay:4,desc:'Baseline power and wear.'},
 overdrive:{label:'Overdrive',power:1.35,heat:24,wearPerDay:9,desc:'+35% power, hot, fast wear. Best while active.'}
};
const IDLE_CAP_HOURS=10;
function dayKey(now){return new Date(now).toISOString().slice(0,10)}
function initialState(now=Date.now()){
 return{version:2,credits:160,profile:'balanced',
  grid:['core','cooler',null,null,null,'psu',null,null,null,null,null,null],
  wear:8,epoch:1,potGross:12.40,pending:[],receipts:[],cashable:0,spent:0,earnedMock:0,
  completed:{},contractDay:{date:dayKey(now),counts:{}},lastSettleDate:null,lastSettle:null,
  counters:{installs:0,contracts:0,settles:0,profileChanges:0,repairs:0},
  questsClaimed:[],cosmeticsOwned:[],cosmeticEquipped:null,
  founderTest:false,simOffsetDays:0,lastSeenAt:now,idleEarnedTotal:0,idleTankFull:false,
  metrics:[],log:['Guest rig online and ticking. Mock mode: no real ads, offers, money, or payout.']};
}
function migrate(state,now=Date.now()){
 const base=initialState(now),s={...base,...(state||{})};
 s.counters={...base.counters,...(s.counters||{})};
 s.contractDay=s.contractDay&&s.contractDay.counts?s.contractDay:base.contractDay;
 for(const k of['pending','receipts','questsClaimed','cosmeticsOwned','metrics','log'])if(!Array.isArray(s[k]))s[k]=base[k];
 if(!s.lastSeenAt)s.lastSeenAt=now;
 return s;
}
function neighbors(i){const x=i%4,y=Math.floor(i/4),out=[];for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx>=0&&nx<4&&ny>=0&&ny<3)out.push(ny*4+nx)}return out}
function synergyLinks(grid){
 const links=[];let synergy=0;
 grid.forEach((m,i)=>{if(!m)return;
  if(m==='core')neighbors(i).filter(j=>grid[j]==='cooler').slice(0,1).forEach(j=>{synergy+=18;links.push({from:i,to:j,bonus:18,label:'Core + Fan Wall'})});
  if(m==='signal')neighbors(i).filter(j=>grid[j]==='psu').slice(0,1).forEach(j=>{synergy+=12;links.push({from:i,to:j,bonus:12,label:'Signal + Power Cell'})});
 });
 return{synergy,links};
}
function repairCost(state){return Math.ceil(5+Math.min(100,state.wear||0)*0.6)}
function stats(state){
 const s=migrate(state);
 let raw=0,heat=42;
 s.grid.forEach(m=>{if(!m)return;raw+=MODULES[m].power;heat+=MODULES[m].heat});
 const{synergy,links}=synergyLinks(s.grid);
 const profile=PROFILES[s.profile]||PROFILES.balanced;
 heat=Math.max(18,heat+profile.heat);
 const thermal=heat>92?.45:heat>78?.72:heat>64?.9:1;
 const wearFactor=+(1-Math.min(100,s.wear)/200).toFixed(3);
 const effective=Math.round(Math.sqrt(Math.max(0,(raw+synergy)*profile.power))*10*thermal*wearFactor);
 return{raw,synergy,links,heat,thermal,wear:s.wear,wearFactor,effective,
  idleCreditsPerHour:+(effective*0.08).toFixed(2),idleCapHours:IDLE_CAP_HOURS,
  repairCost:repairCost(s),
  state:heat>92?'THROTTLED':heat>78?'HOT':heat>64?'WARM':'STABLE'};
}
function split(gross){
 const r=n=>+(gross*n).toFixed(4);
 return{completer:r(.40),community:r(.20),player:r(.60),margin:r(.25),reserve:r(.15)};
}
function effectiveNow(s,now){return now+(s.simOffsetDays||0)*864e5}
function mature(s,now){
 let moved=0;const t=effectiveNow(s,now);
 s.pending=s.pending.map(p=>{
  if(p.status==='pending'&&new Date(p.clears).getTime()<=t){moved+=p.amount;return{...p,status:'cashable'}}
  return p});
 if(moved>0){s.cashable=+(s.cashable+moved).toFixed(4);
  s.receipts.unshift({id:`mature-${t}`,label:'Holds cleared',amount:+moved.toFixed(4),status:'cashable',at:new Date(t).toISOString()});
  s.log.unshift(`$${moved.toFixed(4)} mock became cashable.`)}
 return moved;
}
function accrueIdle(state,now=Date.now()){
 const s=migrate(state,now);
 const elapsedMs=Math.max(0,now-(s.lastSeenAt||now));
 const hours=Math.min(IDLE_CAP_HOURS,elapsedMs/36e5);
 const earned=+(stats(s).idleCreditsPerHour*hours).toFixed(2);
 s.idleTankFull=elapsedMs/36e5>=IDLE_CAP_HOURS;
 s.lastSeenAt=now;
 if(earned>=0.01){s.credits=+(s.credits+earned).toFixed(2);s.idleEarnedTotal=+(s.idleEarnedTotal+earned).toFixed(2);
  s.receipts.unshift({id:`idle-${now}`,label:`Idle soft credits (${hours.toFixed(1)}h${s.idleTankFull?', tank full':''})`,amount:earned,status:'credits',at:new Date(now).toISOString()});
  s.log.unshift(`Rig ticked while away: +${earned} soft credits${s.idleTankFull?' (10h tank full)':''}.`)}
 mature(s,now);
 s.receipts=s.receipts.slice(0,60);s.log=s.log.slice(0,30);
 return{state:s,idleEarned:earned,idleHours:+hours.toFixed(2)};
}
function metric(s,type,now){s.metrics.unshift({type,at:new Date(now).toISOString()});s.metrics=s.metrics.slice(0,100)}
function applyAction(state,action,now=Date.now()){
 let s=accrueIdle(migrate(state,now),now).state;
 const today=dayKey(effectiveNow(s,now));
 if(s.contractDay.date!==today)s.contractDay={date:today,counts:{}};
 if(action.type==='install'){
  const mod=MODULES[action.module];
  if(!mod||s.grid[action.index])throw Error('Invalid bay/module');
  if(s.credits<mod.cost)throw Error('Not enough credits');
  s.credits=+(s.credits-mod.cost).toFixed(2);s.spent+=mod.cost;s.grid[action.index]=action.module;
  s.counters.installs++;s.log.unshift(`${mod.name} installed in bay ${action.index+1}.`);metric(s,'install',now);
 }
 else if(action.type==='remove'){
  if(!s.grid[action.index])throw Error('Bay empty');
  s.log.unshift(`${MODULES[s.grid[action.index]].name} removed.`);s.grid[action.index]=null;metric(s,'remove',now);
 }
 else if(action.type==='profile'){
  if(!PROFILES[action.profile])throw Error('Invalid profile');
  s.profile=action.profile;s.counters.profileChanges++;
  s.log.unshift(`Profile: ${PROFILES[action.profile].label}. ${PROFILES[action.profile].desc}`);metric(s,'profile',now);
 }
 else if(action.type==='repair'){
  const cost=repairCost(s);
  if(s.wear<=0)throw Error('No wear to repair');
  if(s.credits<cost)throw Error(`Repair needs ${cost} credits`);
  s.credits=+(s.credits-cost).toFixed(2);s.spent+=cost;s.wear=0;s.counters.repairs++;
  s.log.unshift(`Maintenance complete for ${cost} credits. Wear reset, full power restored.`);metric(s,'repair',now);
 }
 else if(action.type==='contract'){
  const c=CONTRACTS.find(x=>x.id===action.contract);if(!c)throw Error('Invalid contract');
  const done=s.contractDay.counts[c.id]||0;
  if(done>=c.dailyCap)throw Error(`Daily mock cap reached for ${c.name} (${c.dailyCap}/day). Real walls cap too.`);
  s.contractDay.counts[c.id]=done+1;s.counters.contracts++;
  const parts=split(c.gross);
  const clears=new Date(effectiveNow(s,now)+c.holdDays*864e5).toISOString();
  if(s.founderTest){
   s.pending.unshift({id:`excluded-${now}`,label:c.name+' (founder test - excluded)',gross:c.gross,amount:0,completer:parts.completer,community:parts.community,margin:parts.margin,reserve:parts.reserve,holdDays:c.holdDays,clears,status:'excluded'});
   s.log.unshift('Founder test exclusion: $0 credited, nothing cashable. Sandbox only.');
  }else{
   s.pending.unshift({id:`mock-${now}-${c.id}`,label:c.name,gross:c.gross,amount:parts.completer,completer:parts.completer,community:parts.community,margin:parts.margin,reserve:parts.reserve,holdDays:c.holdDays,clears,status:'pending'});
   s.potGross=+(s.potGross+parts.community).toFixed(4);
   s.earnedMock=+(s.earnedMock+parts.completer).toFixed(4);
   s.log.unshift(`${c.name}: $${parts.completer.toFixed(2)} pending to you (40%), $${parts.community.toFixed(2)} to community pot (20%), ${c.holdDays}-day hold.`);
  }
  s.completed[c.id]=(s.completed[c.id]||0)+1;metric(s,'contract',now);
 }
 else if(action.type==='settle'){
  if(s.lastSettleDate===today)throw Error('Already settled today. Next settle after UTC midnight.');
  const eff=stats(s).effective;
  const share=eff/(eff+4200);
  const amount=s.founderTest?0:+(s.potGross*share).toFixed(4);
  const entry={id:`day-${s.epoch}`,label:`Day ${s.epoch} community pot share`,gross:s.potGross,amount,completer:0,community:s.potGross,share:+share.toFixed(6),effective:eff,holdDays:7,clears:new Date(effectiveNow(s,now)+7*864e5).toISOString(),status:s.founderTest?'excluded':'pending'};
  s.pending.unshift(entry);s.lastSettle={...entry,at:new Date(now).toISOString()};
  s.earnedMock=+(s.earnedMock+amount).toFixed(4);
  const wearAdd=(PROFILES[s.profile]||PROFILES.balanced).wearPerDay;
  s.wear=Math.min(100,s.wear+wearAdd);
  s.lastSettleDate=today;s.counters.settles++;s.epoch++;
  s.potGross=+(8+((s.epoch*37)%14)).toFixed(2);
  s.log.unshift(`Day settled. Mock community share $${amount.toFixed(4)} pending (7-day hold). Wear +${wearAdd}.`);
  metric(s,'settle',now);
 }
 else if(action.type==='quest'){
  const q=QUESTS.find(x=>x.id===action.quest);if(!q)throw Error('Invalid quest');
  if(s.questsClaimed.includes(q.id))throw Error('Quest already claimed');
  if(!q.check(s))throw Error('Quest not complete yet');
  s.questsClaimed.push(q.id);s.credits=+(s.credits+q.reward).toFixed(2);
  s.receipts.unshift({id:`quest-${q.id}`,label:`Quest: ${q.name}`,amount:q.reward,status:'credits',at:new Date(now).toISOString()});
  s.log.unshift(`Quest complete: ${q.name} (+${q.reward} credits).`);metric(s,'quest',now);
 }
 else if(action.type==='buy-cosmetic'){
  const c=COSMETICS.find(x=>x.id===action.cosmetic);if(!c)throw Error('Invalid cosmetic');
  if(s.cosmeticsOwned.includes(c.id)){s.cosmeticEquipped=c.id;s.log.unshift(`${c.name} equipped.`)}
  else{
   if(s.credits<c.cost)throw Error(`Needs ${c.cost} soft credits`);
   s.credits=+(s.credits-c.cost).toFixed(2);s.spent+=c.cost;s.cosmeticsOwned.push(c.id);s.cosmeticEquipped=c.id;
   s.receipts.unshift({id:`cosmetic-${c.id}`,label:`Cosmetic: ${c.name} (mock, style only)`,amount:-c.cost,status:'credits',at:new Date(now).toISOString()});
   s.log.unshift(`${c.name} bought with soft credits and equipped. Zero power, by design.`);
  }
  metric(s,'cosmetic',now);
 }
 else if(action.type==='founder-toggle'){
  s.founderTest=!s.founderTest;
  s.log.unshift(s.founderTest?'Founder test exclusion ON: contracts/settle credit $0.':'Founder test exclusion OFF (guest mock).');
 }
 else if(action.type==='advance'){
  s.simOffsetDays=(s.simOffsetDays||0)+1;
  const moved=mature(s,now);
  s.log.unshift(`[dev] Simulated day advanced. $${moved.toFixed(4)} became cashable.`);
 }
 else if(action.type==='reverse-latest'){
  const p=s.pending.find(x=>x.status==='pending');
  if(!p)throw Error('No pending entry to reverse');
  p.status='reversed';p.reversalReason='Advertiser reversal (mock dev simulation)';
  s.receipts.unshift({id:`rev-${now}`,label:`Reversed: ${p.label}`,amount:-p.amount,status:'reversed',at:new Date(now).toISOString()});
  s.log.unshift(`[dev] Reversal simulated: ${p.label} marked reversed, never silently deleted.`);
 }
 else if(action.type==='cashout'){
  if(s.founderTest)throw Error('Founder test accounts cannot cash out.');
  if(s.cashable<5)throw Error('Mock cash-out minimum is $5');
  s.receipts.unshift({id:`cashout-${now}`,label:'Mock USDC cash-out (no real payout)',amount:-s.cashable,status:'cashable',at:new Date(now).toISOString()});
  s.log.unshift(`Mock USDC cash-out requested: $${s.cashable.toFixed(2)}. No real payout.`);
  s.cashable=0;metric(s,'cashout',now);
 }
 else if(action.type==='reset'){return initialState(now)}
 else throw Error('Unknown action');
 s.pending=s.pending.slice(0,80);s.receipts=s.receipts.slice(0,60);s.log=s.log.slice(0,30);
 return s;
}
function questStatus(state){
 const s=migrate(state);
 return QUESTS.map(q=>({id:q.id,name:q.name,desc:q.desc,reward:q.reward,done:q.check(s),claimed:s.questsClaimed.includes(q.id)}));
}
function ranks(state){
 const eff=stats(state).effective;
 const rivals=[['GarageGhost',210],['ThermalQueen',164],['BayRunner',138],['QuietCircuit',96],['StarterRig',64]]
  .map(([name,power])=>({name,power,simulated:true}));
 return [...rivals,{name:'You (guest)',power:eff,you:true}]
  .sort((a,b)=>b.power-a.power).map((r,i)=>({...r,rank:i+1}));
}
module.exports={MODULES,CONTRACTS,COSMETICS,QUESTS,PROFILES,IDLE_CAP_HOURS,initialState,migrate,stats,split,applyAction,accrueIdle,questStatus,ranks,repairCost};

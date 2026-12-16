'use strict';
const MODULES={
 core:{name:'Synth Core',power:100,heat:22,cost:40,icon:'⬢'},
 cooler:{name:'Fan Wall',power:0,heat:-28,cost:25,icon:'✣'},
 psu:{name:'Power Cell',power:18,heat:6,cost:30,icon:'▦'},
 signal:{name:'Signal Booster',power:32,heat:10,cost:35,icon:'⌁'}
};
const CONTRACTS=[
 {id:'video',name:'Mock rewarded video',gross:0.04,holdDays:7,type:'video'},
 {id:'install',name:'Mock app install',gross:1.20,holdDays:30,type:'install'},
 {id:'survey',name:'Mock survey',gross:0.80,holdDays:45,type:'survey'},
 {id:'trial',name:'Mock trial signup',gross:4.20,holdDays:60,type:'trial'}
];
function initialState(){return{credits:160,profile:'balanced',grid:['core','cooler',null,null,null,'psu',null,null,null,null,null,null],wear:8,epoch:1,potGross:12.40,pending:[],cashable:0,spent:0,earnedMock:0,completed:{},log:['Demo rig online. Mock mode: no real ads, offers, money, or payout.']}}
function neighbors(i){const x=i%4,y=Math.floor(i/4),out=[];for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx>=0&&nx<4&&ny>=0&&ny<3)out.push(ny*4+nx)}return out}
function stats(state){
 let raw=0,heat=42,synergy=0;
 state.grid.forEach((m,i)=>{if(!m)return;raw+=MODULES[m].power;heat+=MODULES[m].heat;
  if(m==='core'&&neighbors(i).some(j=>state.grid[j]==='cooler'))synergy+=18;
  if(m==='signal'&&neighbors(i).some(j=>state.grid[j]==='psu'))synergy+=12;});
 const profile={eco:{p:.82,h:-10},balanced:{p:1,h:0},overdrive:{p:1.35,h:24}}[state.profile]||{p:1,h:0};
 heat=Math.max(18,heat+profile.h);
 const thermal=heat>92?.45:heat>78?.72:heat>64?.9:1;
 const effective=Math.round(Math.sqrt(Math.max(0,(raw+synergy)*profile.p))*10*thermal);
 return{raw,synergy,heat,thermal,effective,state:heat>92?'THROTTLED':heat>78?'HOT':heat>64?'WARM':'STABLE'};
}
function split(gross){return{player:+(gross*.60).toFixed(4),margin:+(gross*.25).toFixed(4),reserve:+(gross*.15).toFixed(4)}}
function applyAction(state,action){
 const s=structuredClone(state);
 if(action.type==='install'){const mod=MODULES[action.module];if(!mod||s.grid[action.index])throw Error('Invalid bay/module');if(s.credits<mod.cost)throw Error('Not enough credits');s.credits-=mod.cost;s.spent+=mod.cost;s.grid[action.index]=action.module;s.log.unshift(`${mod.name} installed in bay ${action.index+1}.`)}
 else if(action.type==='remove'){if(!s.grid[action.index])throw Error('Bay empty');s.log.unshift(`${MODULES[s.grid[action.index]].name} removed.`);s.grid[action.index]=null}
 else if(action.type==='profile'){if(!['eco','balanced','overdrive'].includes(action.profile))throw Error('Invalid profile');s.profile=action.profile;s.log.unshift(`Profile set to ${action.profile}.`)}
 else if(action.type==='repair'){if(s.credits<15)throw Error('Repair needs 15 credits');s.credits-=15;s.spent+=15;s.wear=0;s.log.unshift('Maintenance complete. Wear reset.')}
 else if(action.type==='contract'){const c=CONTRACTS.find(x=>x.id===action.contract);if(!c)throw Error('Invalid contract');const parts=split(c.gross);const clears=new Date(Date.now()+c.holdDays*864e5).toISOString();s.pending.unshift({id:`mock-${Date.now()}`,label:c.name,gross:c.gross,amount:parts.player,margin:parts.margin,reserve:parts.reserve,holdDays:c.holdDays,clears,status:'pending'});s.earnedMock=+(s.earnedMock+parts.player).toFixed(4);s.completed[c.id]=(s.completed[c.id]||0)+1;s.log.unshift(`${c.name}: $${parts.player.toFixed(2)} pending, ${c.holdDays}-day hold.`)}
 else if(action.type==='settle'){const share=stats(s).effective/(stats(s).effective+4200);const amount=+(s.potGross*.60*share).toFixed(4);s.pending.unshift({id:`epoch-${s.epoch}`,label:`Epoch ${s.epoch} pot share`,gross:s.potGross,amount,margin:+(s.potGross*.25).toFixed(4),reserve:+(s.potGross*.15).toFixed(4),holdDays:7,clears:new Date(Date.now()+7*864e5).toISOString(),status:'pending'});s.earnedMock=+(s.earnedMock+amount).toFixed(4);s.epoch++;s.potGross=+(8+Math.random()*14).toFixed(2);s.wear=Math.min(100,s.wear+4);s.log.unshift(`Epoch settled. Mock share $${amount.toFixed(4)} pending.`)}
 else if(action.type==='advance'){const now=Date.now()+864e5;let moved=0;s.pending=s.pending.map(p=>{if(p.status==='pending'&&new Date(p.clears)<=new Date(now)){moved+=p.amount;return{...p,status:'cashable'}}return p});s.cashable=+(s.cashable+moved).toFixed(4);s.log.unshift(`Simulated day advanced. $${moved.toFixed(4)} became cashable.`)}
 else if(action.type==='cashout'){if(s.cashable<5)throw Error('Mock cash-out minimum is $5');s.log.unshift(`Mock USDC cash-out requested: $${s.cashable.toFixed(2)}. No real payout.`);s.cashable=0}
 else if(action.type==='reset'){return initialState()}
 else throw Error('Unknown action');
 s.log=s.log.slice(0,30);return s;
}
module.exports={MODULES,CONTRACTS,initialState,stats,split,applyAction};

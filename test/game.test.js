const test=require('node:test'),assert=require('node:assert/strict');
const {initialState,stats,split,applyAction,accrueIdle,repairCost}=require('../src/game');
const T0=Date.UTC(2026,11,15,12,0,0);
test('hybrid split sums to gross',()=>{const s=split(10);assert.equal(s.completer,4);assert.equal(s.community,2);assert.equal(s.player+s.margin+s.reserve,10)});
test('synergy and heat affect effective power',()=>{const s=initialState(T0);const a=stats(s);s.profile='overdrive';const b=stats(s);assert.ok(a.synergy>0);assert.ok(b.heat>a.heat);assert.ok(a.links.length>0)});
test('mock contract: 40% completer pending, 20% to pot',()=>{
 const s=applyAction(initialState(T0),{type:'contract',contract:'trial'},T0);
 assert.equal(s.pending[0].amount,1.68);assert.equal(s.pending[0].community,0.84);
 assert.equal(s.pending[0].holdDays,60);assert.ok(s.potGross>12.40)});
test('contract daily cap enforced',()=>{
 let s=initialState(T0);
 s=applyAction(s,{type:'contract',contract:'trial'},T0);
 assert.throws(()=>applyAction(s,{type:'contract',contract:'trial'},T0),/Daily mock cap/)});
test('install spends credits',()=>{const s=applyAction(initialState(T0),{type:'install',index:2,module:'cooler'},T0);assert.equal(s.credits,135)});
test('wear reduces power, repair cost scales',()=>{
 const s=initialState(T0);const fresh=stats({...s,wear:0}).effective;
 const worn=stats({...s,wear:80}).effective;
 assert.ok(worn<fresh);assert.ok(repairCost({wear:80})>repairCost({wear:8}))});
test('idle accrual capped at 10h soft credits',()=>{
 const s=initialState(T0);
 const {state,idleEarned,idleHours}=accrueIdle(s,T0+48*36e5);
 assert.equal(idleHours,10);assert.ok(idleEarned>0);assert.equal(state.idleTankFull,true);
 assert.ok(state.credits>160)});
test('settle once per day, wear by profile',()=>{
 let s=applyAction(initialState(T0),{type:'profile',profile:'overdrive'},T0);
 s=applyAction(s,{type:'settle'},T0);
 assert.equal(s.pending[0].status,'pending');assert.equal(s.wear,17);
 assert.throws(()=>applyAction(s,{type:'settle'},T0+36e5),/Already settled/)});
test('founder exclusion credits zero',()=>{
 let s=applyAction(initialState(T0),{type:'founder-toggle'},T0);
 s=applyAction(s,{type:'contract',contract:'trial'},T0);
 assert.equal(s.pending[0].amount,0);assert.equal(s.pending[0].status,'excluded');
 assert.throws(()=>applyAction({...s,cashable:10},{type:'cashout'},T0),/cannot cash out/)});
test('quest and cosmetic flow',()=>{
 let s=applyAction(initialState(T0),{type:'install',index:2,module:'signal'},T0);
 s=applyAction(s,{type:'quest',quest:'first-module'},T0);
 assert.ok(s.questsClaimed.includes('first-module'));
 s=applyAction(s,{type:'buy-cosmetic',cosmetic:'amber-frame'},T0);
 assert.equal(s.cosmeticEquipped,'amber-frame')});
test('reversal marks, never deletes',()=>{
 let s=applyAction(initialState(T0),{type:'contract',contract:'video'},T0);
 s=applyAction(s,{type:'reverse-latest'},T0);
 assert.equal(s.pending[0].status,'reversed')});

const test=require('node:test'),assert=require('node:assert/strict');
const {initialState,stats,split,applyAction}=require('../src/game');
test('split sums to gross',()=>{const s=split(10);assert.equal(s.player+s.margin+s.reserve,10)});
test('synergy and heat affect effective power',()=>{const s=initialState();const a=stats(s);s.profile='overdrive';const b=stats(s);assert.ok(a.synergy>0);assert.ok(b.heat>a.heat)});
test('mock contract creates pending hold',()=>{const s=applyAction(initialState(),{type:'contract',contract:'trial'});assert.equal(s.pending[0].amount,2.52);assert.equal(s.pending[0].holdDays,60)});
test('install spends credits',()=>{const s=applyAction(initialState(),{type:'install',index:2,module:'cooler'});assert.equal(s.credits,135)});

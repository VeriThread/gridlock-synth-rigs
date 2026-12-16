const test=require('node:test'),assert=require('node:assert/strict');
const {server}=require('../src/server');
test('health, guest state, pages, admin stub, postback idempotency',async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=`http://127.0.0.1:${server.address().port}`;
 try{
  const health=await(await fetch(base+'/health')).json();
  assert.equal(health.ok,true);assert.equal(health.version,2);
  const res=await fetch(base+'/api/state');
  assert.match(res.headers.get('set-cookie')||'',/gridlock_guest=/);
  const state=await res.json();
  assert.ok(state.stats.effective>0);assert.ok(state.quests.length>0);assert.ok(state.ranks.length>0);
  const home=await(await fetch(base+'/')).text();
  assert.match(home,/Not mining\. Just receipts\./);assert.match(home,/bottomnav/);
  for(const p of['/help','/corrections','/receipts','/terms','/privacy']){
   const r=await fetch(base+p);assert.equal(r.status,200,p)}
  const admin=await fetch(base+'/api/admin');assert.equal(admin.status,401);
  const devBlocked=await fetch(base+'/api/action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'advance'})});
  assert.equal(devBlocked.status,403);
  const body=JSON.stringify({test:true,tx_id:'test-1',user_id:'demo',gross:10,status:'pending'});
  const first=await fetch(base+'/api/postbacks/mocknet',{method:'POST',headers:{'content-type':'application/json'},body});
  assert.equal(first.status,202);
  const second=await(await fetch(base+'/api/postbacks/mocknet',{method:'POST',headers:{'content-type':'application/json'},body})).json();
  assert.equal(second.duplicate,true);
  assert.equal(second.record.split.completer,4);
 }finally{await new Promise(r=>server.close(r))}
});

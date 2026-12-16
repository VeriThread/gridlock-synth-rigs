const test=require('node:test'),assert=require('node:assert/strict');
const {server}=require('../src/server');
test('health, state, test postback idempotency',async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=`http://127.0.0.1:${server.address().port}`;
 try{
  const health=await(await fetch(base+'/health')).json();assert.equal(health.ok,true);
  const state=await(await fetch(base+'/api/state')).json();assert.ok(state.stats.effective>0);
  const body=JSON.stringify({test:true,tx_id:'test-1',user_id:'demo',gross:10,status:'pending'});
  const first=await fetch(base+'/api/postbacks/mocknet',{method:'POST',headers:{'content-type':'application/json'},body});
  assert.equal(first.status,202);
  const second=await(await fetch(base+'/api/postbacks/mocknet',{method:'POST',headers:{'content-type':'application/json'},body})).json();
  assert.equal(second.duplicate,true);
 }finally{await new Promise(r=>server.close(r))}
});

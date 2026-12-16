'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {MODULES,CONTRACTS,COSMETICS,PROFILES,stats,applyAction,split,accrueIdle,migrate,questStatus,ranks}=require('./game');
const {createStore}=require('./store');
const store=createStore();
const pub=path.join(__dirname,'..','public');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml'};
const metricsCounts={};
function send(res,code,body,type='application/json',extra={}){
 res.writeHead(code,{'content-type':type,'cache-control':'no-store','x-content-type-options':'nosniff',...extra});
 res.end(typeof body==='string'?body:JSON.stringify(body));
}
function readBody(req){return new Promise((resolve,reject)=>{let data='';req.on('data',c=>{data+=c;if(data.length>1e6)reject(Error('Body too large'))});req.on('end',()=>resolve(data));req.on('error',reject)})}
async function jsonBody(req){const raw=await readBody(req);return{raw,json:raw?JSON.parse(raw):{}}}
function guestId(req,res){
 const cookie=(req.headers.cookie||'').match(/gridlock_guest=([A-Za-z0-9-]{8,64})/);
 const header=String(req.headers['x-guest-id']||'').replace(/[^A-Za-z0-9-]/g,'').slice(0,64);
 if(cookie)return 'guest:'+cookie[1];
 if(header.length>=8)return 'guest:'+header;
 const id=crypto.randomUUID();
 res.setHeader('set-cookie',`gridlock_guest=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`);
 return 'guest:'+id;
}
function payload(state,extra={}){
 return{state,stats:stats(state),modules:MODULES,contracts:CONTRACTS,cosmetics:COSMETICS,
  profiles:PROFILES,quests:questStatus(state),ranks:ranks(state),...extra};
}
function verifyPostback(req,raw,body){
 const secret=process.env.POSTBACK_SECRET;
 if(body.test===true&&process.env.NODE_ENV!=='production')return true;
 if(!secret)return false;
 const sig=req.headers['x-signature']||'';
 const expected=crypto.createHmac('sha256',secret).update(raw).digest('hex');
 return sig.length===expected.length&&crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expected));
}
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/health')return send(res,200,{ok:true,service:'gridlock-synth-rigs',version:2,mode:'mock',database:process.env.DATABASE_URL?'postgres':'memory',time:new Date().toISOString()});
  if(url.pathname==='/api/guest'&&req.method==='POST'){
   const id=guestId(req,res);
   const {state,idleEarned}=accrueIdle(migrate(await store.get(id)));
   await store.set(id,state);
   return send(res,200,payload(state,{idleEarned,guest:true,warning:'Guest mock session. No real account, ads, offers, money, or payout.'}));
  }
  if(url.pathname==='/api/demo-login'&&req.method==='POST'){
   const id=guestId(req,res);
   let state=migrate(await store.get(id));state.founderTest=true;await store.set(id,state);
   return send(res,200,{user:{name:'Founder Test (excluded)',founderTest:true},warning:'Founder test exclusion ON: contracts and settle credit $0, nothing cashable. Sandbox only.'});
  }
  if(url.pathname==='/api/state'&&req.method==='GET'){
   const id=guestId(req,res);
   const {state,idleEarned,idleHours}=accrueIdle(migrate(await store.get(id)));
   await store.set(id,state);
   return send(res,200,payload(state,{idleEarned,idleHours}));
  }
  if(url.pathname==='/api/action'&&req.method==='POST'){
   const{json}=await jsonBody(req);
   if(['advance','reset','reverse-latest'].includes(json.type)&&json.dev!==true)
    return send(res,403,{error:'Dev actions require ?dev=1'});
   const id=guestId(req,res);
   const current=await store.get(id);
   const state=applyAction(current,json);
   await store.set(id,state);
   metricsCounts[json.type]=(metricsCounts[json.type]||0)+1;
   return send(res,200,payload(state));
  }
  if(url.pathname==='/api/metrics'&&req.method==='POST'){
   const{json}=await jsonBody(req);
   const type=String(json.type||'unknown').replace(/[^a-z0-9_-]/gi,'').slice(0,40)||'unknown';
   metricsCounts[type]=(metricsCounts[type]||0)+1;
   return send(res,202,{ok:true});
  }
  if(url.pathname==='/api/admin'){
   const token=process.env.ADMIN_TOKEN;
   if(!token||req.headers.authorization!=='Bearer '+token)
    return send(res,401,{error:'Admin stub is private. Set ADMIN_TOKEN and authenticate.'});
   return send(res,200,{ok:true,mode:'mock',killSwitch:false,founderExclusionEnforced:true,
    metrics:metricsCounts,note:'Stub: postback log, reversal queue, flagged accounts, and kill switch land before real offers.'});
  }
  if(url.pathname.startsWith('/api/postbacks/')&&req.method==='POST'){
   const network=url.pathname.split('/').pop();const{raw,json}=await jsonBody(req);
   if(!verifyPostback(req,raw,json))return send(res,401,{error:'Invalid signature or test mode disabled'});
   if(!json.tx_id||!json.user_id||typeof json.gross!=='number')return send(res,400,{error:'tx_id, user_id, numeric gross required'});
   const record={network,...json,split:split(json.gross),status:json.status||'pending',receivedAt:new Date().toISOString(),mock:json.test===true};
   const result=await store.recordPostback(String(json.tx_id),record);
   return send(res,result.duplicate?200:202,{ok:true,duplicate:result.duplicate,record:result.value,note:'Stub only: recorded idempotently, no balance credited until network approval, reversal window, and counsel gates pass.'});
  }
  if(url.pathname==='/api/economy'){
   const gross=Number(url.searchParams.get('gross')||10);
   return send(res,200,{gross,split:split(gross),model:'40% completer + 20% community pot = 60% players, 25% margin, 15% reversal reserve',
    holds:{video:7,install:30,survey:45,trial:60},cashoutMinimum:5});
  }
  let file=url.pathname==='/'?'index.html':url.pathname.slice(1);
  if(['terms','privacy','help','corrections','receipts'].includes(file))file+='.html';
  const full=path.normalize(path.join(pub,file));
  if(!full.startsWith(pub)||!fs.existsSync(full)||fs.statSync(full).isDirectory())return send(res,404,{error:'Not found'});
  return send(res,200,fs.readFileSync(full,'utf8'),types[path.extname(full)]||'text/plain');
 }catch(e){return send(res,400,{error:e.message})}
});
if(require.main===module){const port=Number(process.env.PORT||3000);server.listen(port,'0.0.0.0',()=>console.log(`GRIDLOCK mock v2 listening on ${port}`))}
module.exports={server,verifyPostback};

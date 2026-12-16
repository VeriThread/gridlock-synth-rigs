'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {MODULES,CONTRACTS,stats,applyAction,split}=require('./game');
const {createStore}=require('./store');
const store=createStore();
const pub=path.join(__dirname,'..','public');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml'};
function send(res,code,body,type='application/json'){res.writeHead(code,{'content-type':type,'cache-control':'no-store','x-content-type-options':'nosniff'});res.end(typeof body==='string'?body:JSON.stringify(body))}
function readBody(req){return new Promise((resolve,reject)=>{let data='';req.on('data',c=>{data+=c;if(data.length>1e6)reject(Error('Body too large'))});req.on('end',()=>resolve(data));req.on('error',reject)})}
async function jsonBody(req){const raw=await readBody(req);return{raw,json:raw?JSON.parse(raw):{}}}
function userId(req){const auth=req.headers.authorization||'';return auth==='Bearer demo-token'?'demo':'demo'}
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
  if(url.pathname==='/health')return send(res,200,{ok:true,service:'gridlock-synth-rigs',mode:'mock',database:process.env.DATABASE_URL?'postgres':'memory',time:new Date().toISOString()});
  if(url.pathname==='/api/demo-login'&&req.method==='POST')return send(res,200,{token:'demo-token',user:{id:'demo',name:'Demo Operator',founderTest:true},warning:'Demo auth placeholder. No real account, ads, offers, money, or payout.'});
  if(url.pathname==='/api/state'&&req.method==='GET'){const state=await store.get(userId(req));return send(res,200,{state,stats:stats(state),modules:MODULES,contracts:CONTRACTS})}
  if(url.pathname==='/api/action'&&req.method==='POST'){const{json}=await jsonBody(req);const current=await store.get(userId(req));const state=applyAction(current,json);await store.set(userId(req),state);return send(res,200,{state,stats:stats(state)})}
  if(url.pathname.startsWith('/api/postbacks/')&&req.method==='POST'){
   const network=url.pathname.split('/').pop();const{raw,json}=await jsonBody(req);
   if(!verifyPostback(req,raw,json))return send(res,401,{error:'Invalid signature or test mode disabled'});
   if(!json.tx_id||!json.user_id||typeof json.gross!=='number')return send(res,400,{error:'tx_id, user_id, numeric gross required'});
   const record={network,...json,split:split(json.gross),status:json.status||'pending',receivedAt:new Date().toISOString(),mock:json.test===true};
   const result=await store.recordPostback(String(json.tx_id),record);
   return send(res,result.duplicate?200:202,{ok:true,duplicate:result.duplicate,record:result.value,note:'Stub only: recorded idempotently, no balance credited until network approval, reversal window, and counsel gates pass.'});
  }
  if(url.pathname==='/api/economy'){const gross=Number(url.searchParams.get('gross')||10);return send(res,200,{gross,split:split(gross),holds:{video:7,install:30,survey:45,trial:60},cashoutMinimum:5})}
  let file=url.pathname==='/'?'index.html':url.pathname.slice(1);
  if(file==='terms')file='terms.html';if(file==='privacy')file='privacy.html';
  const full=path.normalize(path.join(pub,file));
  if(!full.startsWith(pub)||!fs.existsSync(full)||fs.statSync(full).isDirectory())return send(res,404,{error:'Not found'});
  return send(res,200,fs.readFileSync(full,'utf8'),types[path.extname(full)]||'text/plain');
 }catch(e){return send(res,400,{error:e.message})}
});
if(require.main===module){const port=Number(process.env.PORT||3000);server.listen(port,'0.0.0.0',()=>console.log(`GRIDLOCK mock listening on ${port}`))}
module.exports={server,verifyPostback};

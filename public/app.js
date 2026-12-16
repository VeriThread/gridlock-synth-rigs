let data,selected='core';
const $=id=>document.getElementById(id);
async function api(path,opts={}){const r=await fetch(path,{headers:{'content-type':'application/json',authorization:'Bearer demo-token'},...opts});const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j}
async function load(){data=await api('/api/state');render()}
async function act(body){try{const r=await api('/api/action',{method:'POST',body:JSON.stringify(body)});data={...data,...r};render()}catch(e){alert(e.message)}}
function render(){const s=data.state,st=data.stats;$('power').textContent=st.effective;$('thermal').textContent=`${st.state} · raw ${st.raw} · synergy +${st.synergy}`;$('heat').textContent=st.heat+'°';$('heatbar').style.width=Math.min(100,st.heat)+'%';$('credits').textContent=s.credits;$('spent').textContent=`spent ${s.spent} · mock earned $${s.earnedMock.toFixed(2)}`;$('balances').textContent=`$${s.pending.filter(p=>p.status==='pending').reduce((a,p)=>a+p.amount,0).toFixed(2)} / $${s.cashable.toFixed(2)}`;$('pot').textContent=`Epoch ${s.epoch} mock gross pot $${s.potGross.toFixed(2)}. Effective Power uses square-root diminishing returns.`;
 $('palette').innerHTML=Object.entries(data.modules).map(([k,m])=>`<button class="${selected===k?'selected':''}" onclick="selected='${k}';render()">${m.icon} ${m.name} · ${m.cost}</button>`).join('');
 $('grid').innerHTML=s.grid.map((m,i)=>m?`<button class="bay" onclick="act({type:'remove',index:${i}})"><b>${data.modules[m].icon}</b>${data.modules[m].name}<small>tap remove</small></button>`:`<button class="bay empty" onclick="act({type:'install',index:${i},module:selected})">Empty bay ${i+1}</button>`).join('');
 $('contracts').innerHTML=data.contracts.map(c=>`<button onclick="act({type:'contract',contract:'${c.id}'})">${c.name}<br>$${c.gross.toFixed(2)} gross · ${c.holdDays}d hold</button>`).join('');
 $('ledger').innerHTML=s.pending.length?s.pending.map(p=>`<div class="ledgerrow"><span>${p.label}<br><small>${p.status} · clears ${new Date(p.clears).toLocaleDateString()}</small></span><b>$${p.amount.toFixed(4)}</b></div>`).join(''):'No pending rewards yet.';
 $('log').innerHTML=s.log.map(x=>`<li>${x}</li>`).join('');}
document.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>act({type:'profile',profile:b.dataset.profile}));
$('repair').onclick=()=>act({type:'repair'});$('settle').onclick=()=>act({type:'settle'});$('advance').onclick=()=>act({type:'advance'});$('cashout').onclick=()=>act({type:'cashout'});$('reset').onclick=()=>act({type:'reset'});
$('login').onclick=async()=>{const r=await api('/api/demo-login',{method:'POST',body:'{}'});alert(r.warning)};
load();
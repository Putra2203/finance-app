'use strict';
/* ================= shell ================= */
const V={};
const TABS=[['home','Home','home'],['activity','Activity','list'],['plan','Plan','plan'],['wealth','Wealth','wealth'],['assistant','Assistant','spark']];
const SUBS={activity:[['tx','Transactions'],['wallets','Wallets'],['sync','Sync']],plan:[['budget','Budget'],['payday','Payday'],['bills','Bills'],['afford','Can I afford it?']],wealth:[['overview','Overview'],['goals','Goals'],['portfolio','Portfolio'],['projection','Projection']],assistant:[['chat','Chat'],['insights','Insights']]};
const sysTheme=document.documentElement.getAttribute('data-theme');
function applyTheme(){const r=document.documentElement;if(S.set.theme==='system'){if(sysTheme)r.setAttribute('data-theme',sysTheme);else r.removeAttribute('data-theme')}else r.setAttribute('data-theme',S.set.theme)}
const initials=()=>S.user.name.split(/\s+/).map(w=>w[0]||'').join('').slice(0,2).toUpperCase();
const inCyc=x=>{const d=P(x.t);return d>=m.c.s&&d<m.c.e};
const relT=d=>{const mi=Math.round((NOW-d)/6e4);if(mi<1)return 'Just now';if(mi<60)return mi+' min ago';if(mi<24*60&&dayDiff(NOW,d)===0)return fT(d);const dd=dayDiff(NOW,d);if(dd===1)return 'Yesterday '+fT(d);return fDs(d)};
function nextPayday(){const pd=S.set.payday;let d=new Date(NOW.getFullYear(),NOW.getMonth(),pd);if(NOW.getDate()>=pd)d=new Date(NOW.getFullYear(),NOW.getMonth()+1,pd);
 if(S.set.weekendShift){if(d.getDay()===6)d.setDate(d.getDate()-1);if(d.getDay()===0)d.setDate(d.getDate()-2)}return d}
const seg=(items,cur,a='sub')=>`<div class="seg" role="tablist">${items.map(([v,l])=>`<button role="tab" aria-selected="${v===cur}" class="${v===cur?'on':''}" data-a="${a}" data-v="${v}">${l}</button>`).join('')}</div>`;
function setHash(){try{history.replaceState(null,'','#'+ui.tab+(SUBS[ui.tab]?'-'+ui.sub[ui.tab]:''))}catch(e){}}

function header(){const unread=S.notifs.filter(n=>!n.read).length,h=NOW.getHours();
 const greet=h<11?'Good morning':h<15?'Good afternoon':h<19?'Good evening':'Good night';
 const t=ui.tab==='home'?`${greet}, ${esc(S.user.name.split(' ')[0])}`:TABS.find(x=>x[0]===ui.tab)[1];
 return `<div class="hrow"><div><div class="eyebrow">${fD(NOW)} · sample data</div><h1>${t}</h1></div><div class="hicons">
 <button class="ib" data-a="notifs" aria-label="Notifications${unread?`, ${unread} unread`:''}">${ic('bell')}${unread?`<i class="badge">${unread}</i>`:''}</button>
 <button class="ib av" data-a="profile" aria-label="Profile">${initials()}</button>
 <button class="ib" data-a="settings" aria-label="Settings">${ic('gear')}</button></div></div>
 ${SUBS[ui.tab]?seg(SUBS[ui.tab],ui.sub[ui.tab]):''}`}
const nav=()=>`<div class="brand"><span class="logo">${LOGO}</span>Compound</div>`+TABS.map(([k,l,i])=>`<button class="${ui.tab===k?'on':''}" data-a="tab" data-v="${k}" aria-current="${ui.tab===k?'page':'false'}">${ic(i,23)}<span>${l}</span><span class="pip"></span></button>`).join('');

function render(){m=M();applyTheme();
 $('#hdr').innerHTML=header();
 const main=$('#main');main.querySelectorAll('[data-chart]').forEach(el=>RO.unobserve(el));
 main.innerHTML=`<div class="view">${V[ui.tab]()}</div>`;
 $('#nav').innerHTML=nav();mountCharts(main);
 if(ui.pages.length)renderPages();save()}
function openPage(title,fn){ui.pages.push({title,fn});renderPages(true)}
function renderPages(anim){const host=$('#pages');const sc=[...host.querySelectorAll('.pg-b')].map(e=>e.scrollTop);
 host.querySelectorAll('[data-chart]').forEach(el=>RO.unobserve(el));
 host.innerHTML=ui.pages.map((p,i)=>`<section class="pg ${anim&&i===ui.pages.length-1?'enter':''}" style="z-index:${30+i}" role="dialog" aria-label="${esc(typeof p.title==='function'?p.title():p.title)}"><header class="pg-h"><button class="ib" data-a="back" aria-label="Back">${ic('back')}</button><h2>${esc(typeof p.title==='function'?p.title():p.title)}</h2><span class="pg-x"></span></header><div class="pg-b">${p.fn()}</div></section>`).join('');
 host.querySelectorAll('.pg-b').forEach((e,i)=>{if(sc[i]&&!(anim&&i===ui.pages.length-1))e.scrollTop=sc[i]});
 mountCharts(host);document.body.classList.toggle('noscroll',ui.pages.length>0)}
function goTo(tab,sub){closeSheets();ui.pages=[];renderPages();ui.tab=tab;if(sub)ui.sub[tab]=sub;setHash();render();window.scrollTo(0,0)}

/* ================= shared pieces ================= */
function txRow(x,showDate){const c=CATS[x.cat]||CATS.other,d=P(x.t),w=W(x.w);
 const cls=x.type==='income'||(x.type==='adjust'&&x.amt>0)?'pos':x.type==='expense'?'':'neu';
 const amt=x.type==='income'?rp(x.amt,{sign:1}):x.type==='expense'?rp(-x.amt):x.type==='adjust'?rp(x.amt,{sign:1}):rp(x.amt);
 const meta=x.type==='transfer'?`Transfer · ${esc(w?.n||'?')} → ${esc(W(x.to)?.n||'?')}`:`${c.n} · ${esc(w?.n||'Removed wallet')}`;
 return `<button class="tx" data-a="tx" data-id="${x.id}"><span class="cic" style="--c:${c.c}">${ic(c.i,18)}</span><span class="tx-m"><b>${esc(x.name)}</b><small>${meta}</small></span><span class="tx-r"><b class="amt ${cls}">${amt}</b><small>${x.review?'<i class="pill warn">Review</i>':''}${x.src==='auto'?`<i class="src" title="Imported from Gmail" aria-label="Imported from Gmail">${ic('mail',13)}</i>`:`<i class="src" style="color:var(--mute)" title="Added manually" aria-label="Added manually">${ic('edit',12)}</i>`}${showDate?fDs(d)+' · ':''}${fT(d)}</small></span></button>`}
function goalCard(g){const cur=gcur(g),p=cur/g.tgt,eta=goalEta(g),nm=nextMs(g),col=g.c==='#C8F26A'?'var(--brand)':g.c;
 return `<button class="card" style="text-align:left;width:100%;color:inherit" data-a="goal" data-id="${g.id}">
 <div class="ch"><div style="display:flex;gap:10px;align-items:center"><span class="cic" style="--c:${col}">${ic(g.ic,20)}</span><div><h3>${esc(g.n)}</h3><span class="lbl">${g.main?'Main goal · ':''}${rpS(g.mo)}/month</span></div></div>${ic('chev',18)}</div>
 <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:8px"><span class="mid">${rp(cur)}</span><b class="pos">${pct(Math.min(p,1),1)}</b></div>
 ${barH(p)}
 <div style="display:flex;justify-content:space-between;gap:8px;margin-top:8px" class="lbl"><span>of ${rp(g.tgt)}</span><span>Est. ${p>=1?'reached':fMY(eta)}</span></div>
 <div class="note" style="margin-top:6px">${ic('flag',14)}<span>Next milestone ${rpS(nm)} · ${rp(Math.max(0,nm-cur))} to go</span></div></button>`}
function alerts(){const a=[];
 for(const [k,lim] of Object.entries(S.budget.cats)){const s=m.byCat[k]||0;if(!CATS[k])continue;
  if(s>lim)a.push({c:'var(--neg)',i:'alert',t:`${CATS[k].n} is ${pct((s-lim)/lim)} over budget`,s:`${rp(s)} of ${rp(lim)} this cycle`,go:'plan/budget'});
  else if(s>=lim*.85)a.push({c:'var(--warn)',i:'alert',t:`${CATS[k].n} at ${pct(s/lim)} of budget`,s:`${rp(lim-s)} left for ${m.c.left} days`,go:'plan/budget'})}
 S.bills.filter(b=>!b.done).forEach(b=>{const d=dayDiff(P(b.next),NOW);
  if(d<0)a.push({c:'var(--neg)',i:'clock',t:`${b.n} is overdue`,s:`${rp(b.amt)} was due ${fDs(P(b.next))}`,go:'plan/bills'});
  else if(d<=3)a.push({c:'var(--warn)',i:'clock',t:`${b.n} due ${d===0?'today':d===1?'tomorrow':'in '+d+' days'}`,s:`${rp(b.amt)} from ${esc(W(b.w)?.n||'')}`,go:'plan/bills'})});
 const rv=S.txs.filter(x=>x.review).length+S.sync.failed.length;
 if(rv)a.push({c:'var(--info)',i:'mail',t:`${rv} imported ${rv>1?'items need':'item needs'} review`,s:'From Gmail sync',go:'activity/sync'});
 if(!S.sync.connected)a.push({c:'var(--neg)',i:'mail',t:'Gmail is disconnected',s:'Automatic tracking is paused',go:'activity/sync'});
 return a}
function weekStats(){const a={},b={};let ta=0,tb=0;
 for(const x of S.txs){if(x.type!=='expense'||(CATS[x.cat]||CATS.other).g!=='living')continue;const d=dayDiff(NOW,P(x.t));
  if(d>=0&&d<7){a[x.cat]=(a[x.cat]||0)+x.amt;ta+=x.amt}else if(d>=7&&d<14){b[x.cat]=(b[x.cat]||0)+x.amt;tb+=x.amt}}
 return {a,b,ta,tb}}
function weeklyInsight(){const w=weekStats();const top=Object.entries(w.a).sort((x,y)=>y[1]-x[1])[0];const ch=w.tb?(w.ta-w.tb)/w.tb:0;
 const delivery=sum(S.txs.filter(x=>x.type==='expense'&&inCyc(x)&&/grabfood|gofood/i.test(x.name)),x=>x.amt);
 return {w,top,ch,delivery,short:`You spent ${rp(w.ta)} on daily living in the last 7 days — ${ch>=0?pct(ch)+' more':pct(-ch)+' less'} than the week before.${top?` ${CATS[top[0]].n} led at ${rp(top[1])}.`:''} Food delivery is ${rp(delivery)} this cycle.`}}

/* ================= HOME ================= */
V.home=()=>{const g=S.goals.find(x=>x.main&&!x.arch)||S.goals.find(x=>!x.arch);const c=m.c;
 const dl=m.nw-NWH[NWH.length-1],al=alerts();
 const recent=[...S.txs].sort((a,b)=>b.t.localeCompare(a.t)).slice(0,5);
 const tf=sum(S.txs.filter(x=>x.type==='transfer'&&inCyc(x)),x=>x.amt);
 const tp=m.allowance?m.today/m.allowance:0;
 return `<div class="cols">
 <section class="hero" aria-label="Net worth summary">
  <div class="hero-top"><span class="lbl">Total net worth</span><button class="ib" data-a="privacy" aria-label="${priv()?'Show':'Hide'} amounts">${ic(priv()?'eyeoff':'eye',19)}</button></div>
  <div class="big">${rp(m.nw)}</div>
  <span class="delta ${dl<0?'dn':''}">${ic(dl<0?'arrowDown':'arrowUp',14)} ${rpS(Math.abs(dl))} since last month</span>
  <div class="hsplit"><button data-a="go" data-tab="activity" data-sub="wallets"><span>Available to spend</span><b>${rp(m.spend)}</b></button><button data-a="go" data-tab="activity" data-sub="wallets"><span>${ic('shield',13)}Protected savings</span><b>${rp(m.prot)}</b></button></div>
 </section>
 <div style="display:grid;gap:14px;align-content:start">
  <button class="card allow" data-a="go" data-tab="plan" data-sub="budget" aria-label="Daily allowance, open budget">
   <div><span class="lbl">Safe to spend today</span><div class="mid ${m.leftToday<0?'neg':''}">${rp(Math.max(0,m.leftToday))}</div><span class="sub">${m.leftToday<0?`Over by ${rp(-m.leftToday)} today`:`of ${rp(m.allowance)} daily allowance`}</span></div>
   <div class="ring">${ring(c.left/c.days,86,9,'var(--brand)')}<div><b>${c.left}</b><small>days to<br>payday</small></div></div>
   <div style="grid-column:1/-1">${barH(tp,tp>1?'neg':tp>.8?'warn':'')}<div class="lbl" style="display:flex;justify-content:space-between;gap:8px;margin-top:6px"><span>Spent ${rp(m.today)} today</span><span>Payday ${fDs(nextPayday())}</span></div></div>
  </button>
  <div class="qa">
   <button data-a="addTx"><span>${ic('plus',22)}</span>Add</button>
   <button data-a="addTx" data-type="transfer"><span>${ic('swap',21)}</span>Transfer</button>
   <button data-a="syncNow" ${ui.syncing?'disabled':''}><span>${ui.syncing?'<i class="spin"></i>':ic('sync',21)}</span>${ui.syncing?'Syncing':'Sync'}</button>
   <button data-a="go" data-tab="plan" data-sub="afford"><span>${ic('calc',21)}</span>Afford it?</button>
  </div>
 </div>
 ${g?goalCard(g):''}
 <section class="card"><div class="ch"><h3>This cycle</h3><span class="lbl">${fDs(c.s)} – ${fDs(new Date(c.e-DAY))}</span></div>
  <div class="g2"><div class="tile"><small>Income</small><b class="pos">${rp(m.inc)}</b></div><div class="tile"><small>Expenses</small><b>${rp(m.exp)}</b></div><div class="tile"><small>Saved so far</small><b>${rp(m.savings)}</b></div><div class="tile"><small>Saving rate</small><b>${pct(m.rate)}</b></div></div>
  <p class="note" style="margin:10px 0 0">${ic('info',14)}<span>Internal transfers (${rp(tf)}) are not counted as expenses.</span></p></section>
 ${al.length?`<section class="card"><div class="ch"><h3>Alerts</h3><span class="pill">${al.length}</span></div><div style="display:grid;gap:8px">${al.slice(0,4).map(x=>`<button class="alert" data-a="go" data-tab="${x.go.split('/')[0]}" data-sub="${x.go.split('/')[1]}"><span class="ai" style="--c:${x.c}">${ic(x.i,18)}</span><div><b>${x.t}</b><small>${x.s}</small></div>${ic('chev',16)}</button>`).join('')}</div></section>`:''}
 <section class="card"><div class="ch"><h3>Cash flow</h3><div class="lg"><span><i style="background:var(--brand)"></i>Income</span><span><i style="background:var(--exp)"></i>Expenses</span></div></div><div class="readout"></div><div class="fig" data-chart="cash"></div><p class="note" style="margin:6px 0 0">Tap a month to compare. * current cycle to date.</p></section>
 <section class="card"><div class="ch"><h3 style="display:flex;gap:6px;align-items:center">${ic('spark',18)}Weekly insight</h3><span class="mock">Mock AI</span></div><p style="margin:0 0 12px">${weeklyInsight().short}</p><div class="btns" style="justify-content:flex-start"><button class="btn sm" data-a="go" data-tab="assistant" data-sub="insights">Full analysis</button><button class="btn sm ghost" data-a="ask" data-q="How can I reduce my monthly expenses?">Ask how to save</button></div></section>
 <section class="card span"><div class="ch"><h3>Recent transactions</h3><button class="lnk" data-a="go" data-tab="activity" data-sub="tx">View all ${ic('chev',16)}</button></div><div class="list">${recent.map(x=>txRow(x,true)).join('')}</div></section>
 </div>`};
CH.cash=el=>{const d=CASHH.map(r=>({l:r[0],i:r[1],e:r[2]})).concat([{l:MON[NOW.getMonth()],i:m.inc,e:m.exp}]);
 const Wd=el.clientWidth,H=el.clientHeight;if(Wd<80||!H)return;const n=d.length,pl=8,pr=8,pt=12,pb=24;
 const mx=Math.max(...d.flatMap(x=>[x.i,x.e]))*1.12,gw=(Wd-pl-pr)/n,bw=Math.min(22,gw*.3),y=v=>pt+(H-pt-pb)*(1-v/mx);
 const sel=clamp(el._sel??n-1,0,n-1);let g='';
 for(let k=1;k<=3;k++){const yy=y(mx*k/3.4);g+=`<line x1="${pl}" x2="${Wd-pr}" y1="${yy}" y2="${yy}" style="stroke:var(--line)"/>${priv()?'':`<text x="${pl}" y="${yy-4}" class="ax">${rpS(mx*k/3.4,{show:1})}</text>`}`}
 d.forEach((x,i)=>{const cx=pl+gw*i+gw/2,op=i===sel?1:.38;
  g+=`<rect x="${cx-bw-2}" y="${y(x.i)}" width="${bw}" height="${Math.max(0,H-pb-y(x.i))}" rx="5" style="fill:var(--brand);opacity:${op}"/><rect x="${cx+2}" y="${y(x.e)}" width="${bw}" height="${Math.max(0,H-pb-y(x.e))}" rx="5" style="fill:var(--exp);opacity:${op}"/><text x="${cx}" y="${H-6}" text-anchor="middle" class="ax" style="${i===sel?'fill:var(--ink);font-weight:600':''}">${x.l}${i===n-1?'*':''}</text>`});
 el.innerHTML=`<svg width="${Wd}" height="${H}" role="img" aria-label="Income and expenses for the last six cycles">${g}</svg>`;
 const s=d[sel],ro=el.parentElement.querySelector('.readout');
 if(ro)ro.innerHTML=`<span><b>${s.l}${sel===n-1?' (to date)':''}</b></span><span>In <b class="pos">${rp(s.i)}</b></span><span>Out <b>${rp(s.e)}</b></span><span>Net <b>${rp(s.i-s.e,{sign:1})}</b></span>`;
 el._n=n;el._pick=px=>clamp(Math.floor((px-pl)/gw),0,n-1)};

/* ================= ACTIVITY ================= */
V.activity=()=>({tx:vTx,wallets:vWallets,sync:vSync})[ui.sub.activity]();
const DATEF=[['all','All time'],['today','Today'],['7d','Last 7 days'],['cycle','This cycle'],['last','Last cycle']];
function txFiltered(){const f=ui.f,c=m.c,q=f.q.trim().toLowerCase();
 const r=S.txs.filter(x=>{const d=P(x.t);
  if(f.date==='today'&&dayDiff(d,NOW)!==0)return false;
  if(f.date==='7d'&&(dayDiff(NOW,d)>6||dayDiff(NOW,d)<0))return false;
  if(f.date==='cycle'&&(d<c.s||d>=c.e))return false;
  if(f.date==='last'){const ps=new Date(c.s.getFullYear(),c.s.getMonth()-1,c.s.getDate());if(d<ps||d>=c.s)return false}
  if(f.wallet!=='all'&&x.w!==f.wallet&&x.to!==f.wallet)return false;
  if(f.cat!=='all'&&x.cat!==f.cat)return false;
  if(f.type!=='all'&&x.type!==f.type)return false;
  if(q&&!`${x.name} ${(CATS[x.cat]||{}).n||''} ${x.note||''} ${W(x.w)?.n||''} ${x.amt}`.toLowerCase().includes(q))return false;
  return true});
 const s={new:(a,b)=>b.t.localeCompare(a.t),old:(a,b)=>a.t.localeCompare(b.t),high:(a,b)=>b.amt-a.amt,low:(a,b)=>a.amt-b.amt}[f.sort];
 return r.sort(s)}
function txList(){const r=txFiltered();
 if(!r.length)return empty('search','No transactions found',ui.f.q?`Nothing matches “${esc(ui.f.q)}”.`:'Try a different date range or filter.',`<button class="btn sm" data-a="fclear">Clear filters</button>`);
 const out=sum(r.filter(x=>x.type==='expense'),x=>x.amt),inn=sum(r.filter(x=>x.type==='income'),x=>x.amt);
 let h=`<div class="readout"><span><b>${r.length}</b> transactions</span><span>In <b class="pos">${rp(inn)}</b></span><span>Out <b>${rp(out)}</b></span></div>`;
 if(ui.f.sort==='new'||ui.f.sort==='old'){const gr=new Map();r.forEach(x=>{const k=x.t.slice(0,10);if(!gr.has(k))gr.set(k,[]);gr.get(k).push(x)});
  for(const [k,xs] of gr){const d=P(k),dd=dayDiff(NOW,d),lab=dd===0?'Today':dd===1?'Yesterday':fD(d);const net=sum(xs,x=>x.type==='income'?x.amt:x.type==='expense'?-x.amt:0);
   h+=`<div class="dgrp"><span>${lab}</span><span>${net?rp(net,{sign:1}):''}</span></div><div class="list">${xs.map(x=>txRow(x)).join('')}</div>`}}
 else h+=`<div class="list">${r.map(x=>txRow(x,true)).join('')}</div>`;
 return h}
function vTx(){const f=ui.f;const act=['wallet','cat','type'].filter(k=>f[k]!=='all');
 const lab=k=>k==='wallet'?W(f.wallet)?.n:k==='cat'?CATS[f.cat]?.n:{expense:'Expenses',income:'Income',transfer:'Transfers',adjust:'Adjustments'}[f.type];
 return `<div class="toolbar"><label class="search">${ic('search',18)}<input id="q" type="search" data-i="q" placeholder="Search merchant, category, note" value="${esc(f.q)}" aria-label="Search transactions"></label><button class="ib b" data-a="filters" aria-label="Filters">${ic('filter')}${act.length?`<i class="dotn">${act.length}</i>`:''}</button><button class="ib b" data-a="sortS" aria-label="Sort">${ic('sort')}</button></div>
 <div class="chips">${DATEF.map(([k,l])=>`<button class="chip ${f.date===k?'on':''}" data-a="fset" data-k="date" data-v="${k}">${l}</button>`).join('')}</div>
 ${act.length?`<div class="chips">${act.map(k=>`<button class="chip x" data-a="fset" data-k="${k}" data-v="all" aria-label="Remove filter">${esc(lab(k))} ${ic('x',14)}</button>`).join('')}<button class="chip" data-a="fclear">Clear all</button></div>`:''}
 <section class="card" id="txlist">${txList()}</section>
 <button class="fab" data-a="addTx">${ic('plus')}Add</button>`}
function filterBody(){const f=ui.f;const grp=(k,label,opts)=>`<div class="fld"><span>${label}</span><div class="chips wrap">${opts.map(([v,l])=>`<button class="chip ${f[k]===v?'on':''}" data-a="fset" data-k="${k}" data-v="${v}">${esc(l)}</button>`).join('')}</div></div>`;
 return grp('date','Date',DATEF)+grp('wallet','Wallet',[['all','All wallets'],...S.wallets.map(w=>[w.id,w.n])])+grp('cat','Category',[['all','All categories'],...Object.keys(CATS).filter(k=>k!=='adjust').map(k=>[k,CATS[k].n])])+grp('type','Transaction type',[['all','All'],['expense','Expense'],['income','Income'],['transfer','Transfer'],['adjust','Adjustment']])+`<p class="note">${ic('info',14)}<span>${txFiltered().length} transactions match.</span></p>`}

/* --- transaction detail --- */
function openTx(id){const x=S.txs.find(t=>t.id===id);if(!x){toast('Transaction not found','err');return}
 const c=CATS[x.cat]||CATS.other,d=P(x.t),w=W(x.w),to=W(x.to);
 const ty={expense:'Expense',income:'Income',transfer:'Internal transfer',adjust:'Balance adjustment'}[x.type];
 const amt=x.type==='expense'?rp(-x.amt):x.type==='income'?rp(x.amt,{sign:1}):x.type==='adjust'?rp(x.amt,{sign:1}):rp(x.amt);
 sheet('Transaction',`<div style="display:grid;justify-items:center;text-align:center;gap:6px;padding:4px 0 14px"><span class="cic lg" style="--c:${c.c}">${ic(c.i,26)}</span><b style="font-size:17px">${esc(x.name)}</b><div class="big ${x.type==='income'?'pos':''}" style="font-size:36px">${amt}</div><span class="pill ${x.src==='auto'?'info':''}">${ic(x.src==='auto'?'mail':'edit',12)} ${x.src==='auto'?'Imported automatically':'Added manually'}</span></div>
 ${x.review?`<div class="card warnbox" style="margin-bottom:12px;padding:12px;box-shadow:none"><div class="note" style="color:var(--ink)">${ic('alert',16)}<span>Category was guessed from the email. Is <b>${c.n}</b> right?</span></div><div class="btns" style="margin-top:10px"><button class="btn sm pri" data-a="txConfirm" data-id="${x.id}">Yes, looks right</button><button class="btn sm" data-a="txCat" data-id="${x.id}">Change category</button></div></div>`:''}
 <div class="card" style="padding:2px 16px;box-shadow:none"><div class="kv">
  <div><span>Type</span><b>${ty}</b></div>
  ${x.type==='expense'||x.type==='income'?`<button data-a="txCat" data-id="${x.id}"><span>Category</span><b>${c.n}${ic('chev',16)}</b></button>`:''}
  <button data-a="txWallet" data-id="${x.id}"><span>${x.type==='transfer'?'From wallet':'Wallet'}</span><b>${esc(w?.n||'—')}${ic('chev',16)}</b></button>
  ${x.type==='transfer'?`<div><span>To wallet</span><b>${esc(to?.n||'—')}</b></div>`:''}
  <div><span>Date</span><b>${fDy(d)}</b></div><div><span>Time</span><b>${fT(d)}</b></div>
  <button data-a="txSrc" data-id="${x.id}"><span>Source</span><b>${x.src==='auto'?'Gmail · '+(w?.ty==='ewallet'?'ShopeePay':'BCA')+' email':'Manual entry'}${ic('chev',16)}</b></button>
  <button data-a="txNote" data-id="${x.id}"><span>Note</span><b style="max-width:62%;white-space:normal">${x.note?esc(x.note):'<span class="neu">Add a note</span>'}${ic('chev',16)}</b></button>
 </div></div>
 <div class="acts" style="margin-top:14px">
  <button data-a="txEdit" data-id="${x.id}">${ic('edit')}Edit</button>
  <button data-a="txCat" data-id="${x.id}">${ic('pie')}Category</button>
  <button data-a="txWallet" data-id="${x.id}">${ic('wallet')}Wallet</button>
  <button data-a="txNote" data-id="${x.id}">${ic('note')}Note</button>
  <button data-a="txSrc" data-id="${x.id}">${ic('mail')}Source</button>
  <button class="dz" data-a="txDel" data-id="${x.id}">${ic('trash')}Delete</button></div>`)}
const reopenTx=id=>{closeSheets();render();openTx(id)};

/* --- transaction form --- */
let FORM=null;
function txFormBody(d){const ws=S.wallets.filter(w=>!w.arch);const tr=d.type==='transfer';
 return `<div class="seg seg-f" role="tablist">${[['expense','Expense'],['income','Income'],['transfer','Transfer']].map(([k,l])=>`<button type="button" class="${d.type===k?'on':''}" data-a="fType" data-v="${k}">${l}</button>`).join('')}</div>
 ${fld('Amount',amtIn('fAmt',d.amt),{cls:'big'})}
 <div class="${tr?'g2':''}">${fld(tr?'From wallet':'Wallet',selIn('fW',ws.map(w=>[w.id,`${w.n} · ${rp(wbal(w),{show:1})}`]),d.w))}
 ${tr?fld('Destination wallet',selIn('fTo',[['','Choose…'],...ws.map(w=>[w.id,w.n])],d.to)):''}</div>
 ${tr?'':`<div class="fld"><span>Category</span><div class="catgrid">${catsFor(d.type).map(k=>`<button type="button" class="catb ${d.cat===k?'on':''}" data-a="fCat" data-v="${k}" style="--c:${CATS[k].c}">${ic(CATS[k].i,18)}<small>${CATS[k].n}</small></button>`).join('')}</div></div>`}
 ${fld(d.type==='income'?'Source':tr?'Description':'Merchant',`<input id="fName" value="${esc(d.name)}" placeholder="${d.type==='income'?'e.g. PT Nusantara Digital':tr?'Optional':'e.g. Kopi Kenangan'}" maxlength="60" autocomplete="off">`)}
 <div class="g2">${fld('Date',`<input type="date" id="fDate" value="${d.t.slice(0,10)}">`)}${fld('Time',`<input type="time" id="fTime" value="${d.t.slice(11,16)}">`)}</div>
 ${fld('Notes',`<textarea id="fNote" rows="2" maxlength="200" placeholder="Optional">${esc(d.note)}</textarea>`)}`}
function txForm(x,pre={}){const d=x?{...x,to:x.to||''}:{type:pre.type||'expense',amt:pre.amt||0,w:pre.w||S.set.defW,to:pre.to||'',cat:pre.cat||(pre.type==='income'?'salary':'food'),name:pre.name||'',t:pre.t||isoT(NOW),note:pre.note||''};
 if(!W(d.w)||W(d.w).arch)d.w=S.wallets.find(w=>!w.arch)?.id;
 if(d.type==='transfer'&&d.to===d.w)d.to='';
 FORM={d,x,after:pre.after};
 FORM.el=sheet(x?'Edit transaction':d.type==='transfer'?'Transfer money':'Add transaction',`<form id="txf" novalidate data-f="tx">${txFormBody(d)}</form>`,{foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="txSave">${x?'Save changes':'Save transaction'}</button>`,focus:!x&&!pre.amt})}
function txGrab(){const r=FORM.el,d=FORM.d;d.amt=num(val(r,'fAmt'));d.w=val(r,'fW')||d.w;d.to=val(r,'fTo');d.name=val(r,'fName');d.t=(val(r,'fDate')||isoD(NOW))+'T'+(val(r,'fTime')||'12:00');d.note=val(r,'fNote')}
function txSave(){txGrab();const r=FORM.el,d=FORM.d,ox=FORM.x;fClear(r);let ok=true;const tr=d.type==='transfer';
 if(!d.amt){fErr(r,'fAmt','Enter an amount greater than Rp0');ok=false}
 else if(d.amt>1e11){fErr(r,'fAmt','That amount looks too large');ok=false}
 if(!val(r,'fDate')){fErr(r,'fDate','Pick a date');ok=false}
 else if(P(d.t)>new Date(NOW.getTime()+366*DAY)){fErr(r,'fDate','Date is too far in the future');ok=false}
 if(tr){if(!d.to){fErr(r,'fTo','Choose where the money goes');ok=false}else if(d.to===d.w){fErr(r,'fTo','Pick a different wallet from the source');ok=false}
  const from=W(d.w);const back=ox&&ox.w===d.w&&ox.type!=='income'?ox.amt:0;const avail=from.bal+back;
  if(ok&&d.amt>avail){fErr(r,'fAmt',`Only ${rp(avail,{show:1})} available in ${from.n}`);ok=false}}
 if(!ok){toast('Check the highlighted fields','err');return}
 const name=d.name.trim()||(tr?`To ${W(d.to).n}`:CATS[d.cat].n);
 const o={type:d.type,amt:d.amt,w:d.w,to:tr?d.to:null,cat:tr?'transfer':d.cat,name,t:d.t,note:d.note.trim()};
 if(ox){const x=S.txs.find(t=>t.id===ox.id);applyTx(x,-1);Object.assign(x,o,{review:false});applyTx(x);closeSheet();render();toast('Transaction updated')}
 else{addTx(o);closeSheet();render();toast(tr?`Moved ${rp(d.amt,{show:1})} to ${W(d.to).n}`:'Transaction saved');
  if(d.type==='expense'&&CATS[d.cat].g==='living'){const mm=M();const lim=S.budget.cats[d.cat];const sp=mm.byCat[d.cat]||0;
   if(lim&&sp>lim&&sp-d.amt<=lim)notify('budget',`${CATS[d.cat].n} is over budget`,`${rp(sp,{show:1})} of ${rp(lim,{show:1})} spent this cycle.`,{tab:'plan',sub:'budget'});
   else if(mm.leftToday<0)notify('budget',"Over today's allowance",`You're ${rp(-mm.leftToday,{show:1})} past today's safe-to-spend.`,{tab:'plan',sub:'budget'});render()}}
 if(FORM.after)FORM.after()}

/* --- wallets --- */
const WIC={bank:'bank',ewallet:'ewallet',cash:'cash',savings:'shield',invest:'trend'};
const KIND={spend:'Spending',protect:'Protected',invest:'Investment'};
const flowIn=(x,id)=>x.type==='income'||(x.type==='transfer'&&x.to===id)||(x.type==='adjust'&&x.amt>0);
function vWallets(){const ws=S.wallets.filter(w=>!w.arch),ar=S.wallets.filter(w=>w.arch);
 return `<section class="hero"><span class="lbl">Total wallet balance</span><div class="big">${rp(sum(ws,wbal))}</div><span class="lbl">Net worth after debts ${rp(m.nw)}</span>
 <div class="hsplit" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><span>Spending</span><b>${rpS(m.spend)}</b></div><div><span>Protected</span><b>${rpS(m.prot)}</b></div><div><span>Invested</span><b>${rpS(m.invest)}</b></div></div></section>
 <div class="btns"><button class="btn pri" data-a="walletForm">${ic('plus',18)}Add wallet</button><button class="btn" data-a="addTx" data-type="transfer">${ic('swap',18)}Transfer</button></div>
 <div class="cols">${ws.map(walletCard).join('')}</div>
 ${ar.length?`<section class="card"><button class="ch" style="width:100%;margin:0;color:inherit" data-a="toggleArch" aria-expanded="${ui.showArch}"><h3>Archived wallets (${ar.length})</h3>${ic(ui.showArch?'arrowUp':'arrowDown',18)}</button>${ui.showArch?`<div class="list" style="margin-top:6px">${ar.map(w=>`<div class="row"><span class="cic" style="--c:${w.c}">${ic(WIC[w.ty]||'wallet',18)}</span><span class="rm"><b>${esc(w.n)}</b><small>${rp(wbal(w))} · excluded from totals</small></span><button class="btn sm" data-a="unarch" data-id="${w.id}">Restore</button></div>`).join('')}</div>`:''}</section>`:''}`}
function walletCard(w){const rec=S.txs.filter(x=>x.w===w.id||x.to===w.id).sort((a,b)=>b.t.localeCompare(a.t)).slice(0,2);
 return `<button class="card" style="text-align:left;width:100%;color:inherit" data-a="wallet" data-id="${w.id}"><div class="ch" style="margin-bottom:6px"><div style="display:flex;gap:10px;align-items:center;min-width:0"><span class="cic" style="--c:${w.c}">${ic(WIC[w.ty]||'wallet',20)}</span><div style="min-width:0"><h3>${esc(w.n)}</h3><span class="lbl">${esc(w.no||'')}</span></div></div><span class="pill">${KIND[w.k]}</span></div><div class="mid" style="margin:6px 0 8px">${rp(wbal(w))}</div>
 ${rec.length?`<div style="display:grid;gap:4px">${rec.map(x=>`<div class="lbl" style="display:flex;justify-content:space-between;gap:8px"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.name)} · ${fDs(P(x.t))}</span><span style="white-space:nowrap" class="${flowIn(x,w.id)?'pos':''}">${flowIn(x,w.id)?'+':'−'}${rp(Math.abs(x.amt)).replace(/^[−+]/,'')}</span></div>`).join('')}</div>`:'<span class="lbl">No activity yet</span>'}</button>`}
function walletPage(id){const w=W(id);if(!w)return `<div>${empty('wallet','Wallet not found','It may have been removed.')}</div>`;
 const txs=S.txs.filter(x=>x.w===id||x.to===id).sort((a,b)=>b.t.localeCompare(a.t));const cx=txs.filter(inCyc);
 const fin=sum(cx.filter(x=>flowIn(x,id)),x=>Math.abs(x.amt)),fout=sum(cx.filter(x=>!flowIn(x,id)),x=>Math.abs(x.amt));
 return `<div><section class="card" style="text-align:center;display:grid;justify-items:center;gap:4px"><span class="cic lg" style="--c:${w.c}">${ic(WIC[w.ty]||'wallet',26)}</span><span class="lbl">${esc(w.no||'')}</span><div class="big">${rp(wbal(w))}</div>${w.id==='inv'?`<span class="lbl">${rp(hv())} in holdings · ${rp(w.bal)} uninvested cash</span>`:`<span class="pill">${KIND[w.k]}${w.arch?' · archived':''}</span>`}
 <div class="g2" style="margin-top:12px;text-align:left;width:100%"><div class="tile"><small>In this cycle</small><b class="pos">${rp(fin)}</b></div><div class="tile"><small>Out this cycle</small><b>${rp(fout)}</b></div></div></section>
 <div class="acts"><button data-a="addTx" data-type="transfer" data-w="${id}">${ic('swap')}Transfer</button><button data-a="adjust" data-id="${id}">${ic('sliders')}Adjust balance</button><button data-a="walletForm" data-id="${id}">${ic('edit')}Edit</button><button data-a="addTx" data-w="${id}">${ic('plus')}Add</button><button data-a="go" data-tab="activity" data-sub="tx" data-fw="${id}">${ic('list')}All activity</button><button class="dz" data-a="${w.arch?'unarch':'archWallet'}" data-id="${id}">${ic('archive')}${w.arch?'Restore':'Archive'}</button></div>
 <section class="card"><div class="ch"><h3>Recent activity</h3><span class="lbl">${txs.length} total</span></div>${txs.length?`<div class="list">${txs.slice(0,15).map(x=>txRow(x,true)).join('')}</div>`:empty('receipt','No activity yet','Transactions for this wallet will appear here.')}</section></div>`}

/* --- sync --- */
function vSync(){const s=S.sync,pend=S.txs.filter(x=>x.review),last=P(s.last),next=new Date(last.getTime()+36e5);
 const hist=`<section class="card"><div class="ch"><h3>Sync history</h3><span class="lbl">Hourly</span></div>${s.hist.length?`<div class="list">${s.hist.slice(0,10).map((h,i)=>{const st={ok:['check','var(--pos)','Success'],partial:['alert','var(--warn)','Partial'],error:['x','var(--neg)','Failed']}[h.st];return `<button class="row" data-a="syncDetail" data-i="${i}"><span class="cic" style="--c:${st[1]}">${ic(st[0],18)}</span><span class="rm"><b>${st[2]} · ${relT(P(h.at))}</b><small>${h.st==='error'?esc(h.err):`${h.n} imported${h.f?` · ${h.f} failed`:''}`}</small></span><span class="rr"><small>${(h.ms/1000).toFixed(1).replace('.',',')} s</small></span>${ic('chev',16)}</button>`}).join('')}</div>`:empty('history','No syncs yet','Your sync runs will be listed here.')}</section>`;
 if(!s.connected)return `<section class="card errbox"><div style="display:flex;gap:12px;align-items:flex-start"><span class="cic" style="--c:var(--neg)">${ic('mail')}</span><div style="flex:1"><h3>Gmail isn't connected</h3><p class="sub" style="margin:4px 0 12px">Compound reads transaction emails from BCA and ShopeePay to record spending automatically. Automatic sync is paused until you connect.</p><button class="btn pri" data-a="gmailConnect">${ic('mail',18)}Connect Gmail</button></div></div></section>${hist}`;
 return `<section class="card"><div style="display:flex;gap:12px;align-items:center"><span class="cic" style="--c:#D93025">${ic('mail')}</span><div style="flex:1;min-width:0"><h3>Gmail connected</h3><span class="lbl">${esc(s.email)}</span></div><span class="pill pos">${ic('check',12)} Active</span></div>
 <div class="g2" style="margin-top:14px"><div class="tile"><small>Last successful sync</small><b>${relT(last)}</b></div><div class="tile"><small>Next sync</small><b>${fT(next)}</b></div></div>
 <div class="g3" style="margin-top:10px"><div class="tile"><small>Imported</small><b>${s.imported}</b></div><div class="tile"><small>Failed</small><b class="${s.failed.length?'neg':''}">${s.failed.length}</b></div><div class="tile"><small>To review</small><b class="${pend.length?'warn':''}">${pend.length}</b></div></div>
 <div class="btns" style="margin-top:14px"><button class="btn pri" data-a="syncNow" ${ui.syncing?'disabled':''}>${ui.syncing?'<i class="spin"></i>Syncing…':ic('sync',18)+'Sync now'}</button><button class="btn" data-a="gmailConnect" data-re="1">Reconnect</button></div>
 <p class="note" style="margin:10px 0 0">${ic('info',14)}<span>Simulated sync: emails and imports are mock data.</span></p></section>
 ${ui.syncing?`<section class="card" aria-busy="true"><div class="lbl" style="margin-bottom:10px">Reading new emails…</div><div class="skel" style="width:70%;margin-bottom:10px"></div><div class="skel" style="width:92%;margin-bottom:10px"></div><div class="skel" style="width:55%"></div></section>`:''}
 ${s.failed.length||pend.length?`<section class="card warnbox"><div class="ch"><h3>Needs your review</h3><button class="lnk" data-a="reviewNext">Start ${ic('chev',16)}</button></div><div class="list">${s.failed.map(f=>`<button class="row" data-a="fixFailed" data-id="${f.id}"><span class="cic" style="--c:var(--neg)">${ic('alert',18)}</span><span class="rm"><b>Couldn't read: ${esc(f.subj)}</b><small>${esc(f.from)} · ${fDs(P(f.at))}</small></span>${ic('chev',18)}</button>`).join('')}${pend.map(x=>`<button class="row" data-a="tx" data-id="${x.id}"><span class="cic" style="--c:var(--warn)">${ic('pie',18)}</span><span class="rm"><b>${esc(x.name)}</b><small>Category guessed: ${CATS[x.cat].n}</small></span><span class="rr"><b>${rp(x.amt)}</b></span></button>`).join('')}</div></section>`:`<section class="card okbox">${empty('check','All caught up','Every imported email was matched to a transaction.')}</section>`}
 ${hist}`}

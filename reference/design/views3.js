'use strict';
/* ================= notifications & settings pages ================= */
function notifPage(){const F=ui.ncat,list=S.notifs.filter(n=>F==='all'||n.cat===F),un=S.notifs.filter(n=>!n.read).length;
 return `<div><div class="chips">${[['all','All'],...Object.entries(NCAT).map(([k,v])=>[k,v[0]])].map(([k,l])=>`<button class="chip ${F===k?'on':''}" data-a="ncat" data-v="${k}">${l}</button>`).join('')}</div>
 <div class="btns"><button class="btn sm" data-a="nAll" ${un?'':'disabled'}>${ic('check',16)}Mark all as read</button><button class="btn sm" data-a="nPrefs">${ic('gear',16)}Preferences</button><button class="btn sm" data-a="lockPrev">${ic('phone',16)}Lock screen</button></div>
 <section class="card">${list.length?`<div class="list">${list.map(n=>{const c=NCAT[n.cat];return `<div class="row" style="align-items:flex-start"><button style="flex:1;display:flex;gap:12px;text-align:left;color:inherit;min-width:0" data-a="nOpen" data-id="${n.id}"><span class="cic" style="--c:${n.read?'var(--mute)':'var(--brand)'}">${ic(c[1],18)}</span><span class="rm"><b style="white-space:normal">${n.read?'':'<i class="dot" aria-label="Unread"></i>'}${esc(n.title)}</b><small style="white-space:normal">${esc(n.body)}</small><small>${c[0]} · ${relT(P(n.t))}</small></span></button>${n.read?'':`<button class="ib" data-a="nRead" data-id="${n.id}" aria-label="Mark as read">${ic('check',18)}</button>`}</div>`}).join('')}</div>`:empty('bell','All clear','No notifications in this category.')}</section></div>`}
function settingsPage(){const s=S.set;const row=(icn,c,l,sub,a)=>`<button class="row" data-a="${a}"><span class="cic" style="--c:${c}">${ic(icn,18)}</span><span class="rm"><b>${l}</b><small>${sub}</small></span>${ic('chev',18)}</button>`;
 return `<div><button class="card" data-a="sProfile" style="display:flex;gap:14px;align-items:center;text-align:left;color:inherit;width:100%"><span class="ib av" style="width:56px;height:56px;font-size:20px;flex:none">${initials()}</span><span style="flex:1;display:grid;min-width:0"><b style="font-size:18px">${esc(S.user.name)}</b><small class="lbl">${esc(S.user.email)} · Edit profile</small></span>${ic('chev',18)}</button>
 <section class="card" style="padding:2px 16px"><div class="list">
 ${row('sliders','#0B8457','Financial preferences',`Default ${esc(W(s.defW)?.n||'—')} · min ${rpS(s.minDaily,{show:1})}/day · ${s.expReturn}% return`,'sFin')}
 ${row('briefcase','#2F7FD1','Income',`${rp(s.salary,{show:1})} base · up to ${rp(s.maxIncome,{show:1})}`,'sIncome')}
 ${row('plan','#C9952B','Payday',`Every ${s.payday}th${s.weekendShift?' · weekend moves to Friday':''}`,'sPayday')}
 ${row('pie','#E07A3F','Budget',`${rp(S.budget.monthly,{show:1})} · ${s.cycle==='payday'?'payday cycle':'calendar month'}`,'editBudget')}
 ${row('globe','#6D6AE8','Currency & language',`IDR (Rp) · ${s.lang==='en'?'English':'Bahasa Indonesia'}`,'sLang')}</div></section>
 <section class="card" style="padding:2px 16px"><div class="list">
 ${row('mail','#D93025','Gmail integration',S.sync.connected?`Connected · ${esc(S.sync.email)}`:'Not connected','sGmail')}
 ${row('bell','#BE3A2A','Notifications',`${Object.values(s.notif).filter(Boolean).length} of 7 categories on`,'nPrefs')}</div></section>
 <section class="card" style="padding:2px 16px"><div class="list">
 <div class="row" style="border:0;padding-bottom:4px"><span class="cic" style="--c:#56688F">${ic('moon',18)}</span><span class="rm"><b>Appearance</b><small>Follows your device unless set</small></span></div>
 <div style="padding-bottom:12px;border-bottom:1px solid var(--line)">${seg([['system','System'],['light','Light'],['dark','Dark']],s.theme,'theme')}</div>
 <div class="row"><span class="cic" style="--c:#0B5D45">${ic('eyeoff',18)}</span><span class="rm"><b>Privacy mode</b><small>Hide amounts everywhere</small></span>${sw(s.privacy,'privacy')}</div>
 ${row('lock','#5A675F','Privacy & security',`Face ID ${s.faceid?'on':'off'} · auto-lock ${s.autolock}`,'sSec')}
 ${row('download','#2F9E77','Export data','Transactions as CSV, everything as JSON','sExport')}</div></section>
 <section class="card" style="padding:2px 16px"><div class="list">
 ${row('info','#7A8580','About Compound','Version 0.9 prototype','sAbout')}
 ${row('spark','#8B5CF6','Replay onboarding','See the setup flow again','obReplay')}
 ${row('history','#A86400','Reset demo data','Restore the original sample data','sReset')}</div></section>
 <button class="btn danger block" data-a="signOut">${ic('logout',18)}Sign out</button>
 <p class="note" style="justify-content:center;text-align:center">All data is sample data kept in this browser.</p></div>`}

/* ================= onboarding ================= */
const OBN=8;
const obDefaults=()=>({salary:S.set.salary,maxIncome:S.set.maxIncome,payday:S.set.payday,living:S.budget.monthly,trans:S.budget.cats.trans||100000,bca:W('bca')?.bal||0,spay:W('spay')?.bal||0,cash:W('cash')?.bal||0,ef:W('ef')?.bal||0,efT:S.goals.find(g=>g.id==='ef')?.tgt||15000000,mainT:S.goals.find(g=>g.id==='g100')?.tgt||1e8,gmail:S.sync.connected,notif:true,busy:false});
function obView(){const o=ui.ob,d=o.d,i=o.i;let b='',f='';
 const next=(l='Continue')=>`<button class="btn pri block" data-a="obNext">${l}</button>`;
 if(i===0){b=`<div class="ob-hero"><span class="logo" style="position:absolute;top:22px;left:22px;width:52px;height:52px;border-radius:16px;background:rgba(255,255,255,.1)">${LOGO}</span><h1>Compound</h1><p>Build wealth, one day at a time.</p></div>
  <div class="list">${[['calc','Know your daily safe-to-spend','Budget, bills and payday in one number.'],['mail','Track spending automatically','Bank and e-wallet emails become transactions.'],['flag','Reach your first Rp100 juta','Goals and projections that update with you.']].map(([icn,t,s])=>`<div class="row"><span class="cic" style="--c:var(--brand)">${ic(icn,20)}</span><span class="rm"><b>${t}</b><small style="white-space:normal">${s}</small></span></div>`).join('')}</div>`;
  f=`${next('Get started')}<button class="btn ghost block" data-a="obDemo">Explore with demo data</button>`}
 else if(i===1){b=`<h1>Your income</h1><p>Used for payday planning and saving rate.</p>${fld('Monthly base salary',amtIn('ob_salary',d.salary))}${fld('Maximum monthly income',amtIn('ob_maxIncome',d.maxIncome),{hint:'Including bonuses or overtime in a good month'})}${fld('Payday (day of month)',selIn('ob_payday',Array.from({length:28},(_,k)=>[k+1,String(k+1)]),d.payday))}`;f=next()}
 else if(i===2){b=`<h1>Monthly living expenses</h1><p>Your flexible spending: food, groceries, transport, fun. Rent and bills are set up separately.</p>${fld('Monthly living budget',amtIn('ob_living',d.living,'data-x="obLive"'),{hint:`≈ <b id="obDaily">${rp(d.living/30,{show:1})}</b> per day`})}${fld('Of which transportation',amtIn('ob_trans',d.trans))}`;f=next()}
 else if(i===3){b=`<h1>Starting balances</h1><p>What's in each wallet right now?</p>${fld('BCA',amtIn('ob_bca',d.bca))}${fld('ShopeePay',amtIn('ob_spay',d.spay))}${fld('Cash',amtIn('ob_cash',d.cash))}${fld('Emergency fund',amtIn('ob_ef',d.ef),{hint:'Kept separate as protected savings'})}`;f=next()}
 else if(i===4){b=`<h1>Financial goals</h1><p>Start with a safety net, then the first big milestone.</p>${fld('Emergency fund target',amtIn('ob_efT',d.efT),{hint:`About ${Math.round(d.efT/Math.max(1,d.living+2420000))} months of expenses`})}${fld('Main wealth goal',amtIn('ob_mainT',d.mainT),{hint:'Your first Rp100 juta'})}`;f=next()}
 else if(i===5){b=`<h1>Connect Gmail</h1><p>Compound reads only transaction emails from BCA and ShopeePay. It never sends email or reads anything else.</p><section class="card ${d.gmail?'okbox':''}" style="display:flex;gap:12px;align-items:center"><span class="cic" style="--c:#D93025">${ic('mail')}</span><span style="flex:1"><b>${d.gmail?'Connected':'Gmail'}</b><br><small class="lbl">${d.gmail?esc(S.user.email):'Read-only · filtered senders'}</small></span>${d.gmail?`<span class="pill pos">${ic('check',12)} Done</span>`:''}</section><p class="note">${ic('info',14)}<span>Prototype: the connection is simulated.</span></p>`;
  f=d.gmail?next():`<button class="btn pri block" data-a="obGmail" ${d.busy?'disabled':''}>${d.busy?'<i class="spin"></i>Connecting…':'Connect Gmail'}</button><button class="btn ghost block" data-a="obSkip">Skip for now</button>`}
 else if(i===6){b=`<h1>Stay on top of it</h1><p>Payday reminders, budget alerts and bills due — never spam.</p><div class="lock" style="padding:18px 10px"><div class="tm" style="font-size:46px">${fT(NOW)}</div><div class="banner"><span class="logo">${LOGO}</span><div style="flex:1"><div class="bn-h"><span>COMPOUND</span><span>now</span></div><b>Safe to spend today: Rp36.707</b><p>14 days to payday.</p></div></div></div>`;
  f=`<button class="btn pri block" data-a="obNotif">${d.notif?'Enable notifications':'Notifications off'}</button><button class="btn ghost block" data-a="obSkip" data-off="1">Not now</button>`}
 else{const daily=d.living/30;b=`<div class="ob-hero" style="min-height:200px"><h1 style="font-size:32px">You're all set</h1><p>Here's where you're starting.</p></div><div class="g2"><div class="tile"><small>Available to spend</small><b>${rp(d.bca+d.spay+d.cash,{show:1})}</b></div><div class="tile"><small>Protected savings</small><b>${rp(d.ef,{show:1})}</b></div><div class="tile"><small>Daily allowance</small><b>${rp(daily,{show:1})}</b></div><div class="tile"><small>Main goal</small><b>${rpS(d.mainT,{show:1})}</b></div></div>`;f=`<button class="btn pri block" data-a="obFinish">Enter dashboard</button>`}
 return `<div class="ob-top">${i>0?`<button class="ib" data-a="obBack" aria-label="Back">${ic('back')}</button>`:'<span style="width:44px"></span>'}<div class="ob-prog" aria-label="Step ${i+1} of ${OBN}">${Array.from({length:OBN},(_,k)=>`<i class="${k<=i?'on':''}"></i>`).join('')}</div><span class="lbl" style="width:44px;text-align:right">${i+1}/${OBN}</span></div><div class="ob-b">${b}</div><div class="ob-f">${f}</div>`}
function obRender(){const h=$('#onb');if(!ui.ob){h.hidden=true;h.innerHTML='';document.body.classList.toggle('noscroll',ui.pages.length>0);return}h.hidden=false;h.innerHTML=obView();h.scrollTop=0;document.body.classList.add('noscroll')}
function obGrab(){const r=$('#onb'),d=ui.ob.d;['salary','maxIncome','living','trans','bca','spay','cash','ef','efT','mainT'].forEach(k=>{const e=r.querySelector('#ob_'+k);if(e)d[k]=num(e.value)});const p=r.querySelector('#ob_payday');if(p)d.payday=+p.value}

/* ================= actions ================= */
const A={};
const byId=(arr,id)=>arr.find(x=>x.id===id);
A.tab=el=>{ui.tab=el.dataset.v;closeSheets();ui.pages=[];renderPages();setHash();render();window.scrollTo(0,0)};
A.sub=el=>{ui.sub[ui.tab]=el.dataset.v;setHash();render();window.scrollTo(0,0)};
A.go=el=>{if(el.dataset.fw){ui.f={q:'',date:'all',wallet:el.dataset.fw,cat:'all',type:'all',sort:'new'}}goTo(el.dataset.tab,el.dataset.sub)};
A.closeSheet=()=>closeSheet();
A.back=()=>{ui.pages.pop();renderPages()};
A.noop=()=>{};
A.privacy=()=>{S.set.privacy=!S.set.privacy;render();toast(S.set.privacy?'Privacy mode on — amounts hidden':'Privacy mode off','info')};
A.theme=el=>{S.set.theme=el.dataset.v;render()};
A.notifs=()=>{ui.ncat='all';openPage('Notifications',notifPage)};
A.settings=()=>openPage('Settings',settingsPage);
A.profile=()=>sheet('Profile',`<div style="display:grid;justify-items:center;text-align:center;gap:6px;margin-bottom:14px"><span class="ib av" style="width:72px;height:72px;font-size:26px">${initials()}</span><h2>${esc(S.user.name)}</h2><span class="lbl">${esc(S.user.email)}</span></div><section class="card" style="padding:2px 16px;box-shadow:none"><div class="kv"><div><span>City</span><b>${esc(S.user.city)}</b></div><div><span>Member since</span><b>${fDy(P(S.user.since))}</b></div><div><span>Net worth</span><b>${rp(m.nw)}</b></div><div><span>Main goal</span><b>${pct(gcur(S.goals.find(g=>g.id==='g100')||{link:'nw'})/1e8,1)} of Rp100 juta</b></div></div></section>`,{foot:`<button class="btn" data-a="sProfile">${ic('edit',18)}Edit profile</button><button class="btn" data-a="settingsFromSheet">${ic('gear',18)}Settings</button>`});
A.settingsFromSheet=()=>{closeSheets();A.settings()};

/* transactions */
A.tx=el=>openTx(el.dataset.id);
A.addTx=el=>{const t=el.dataset.type,w=el.dataset.w;closeSheets();txForm(null,{type:t||'expense',w,to:t==='transfer'?'':undefined})};
A.fType=el=>{txGrab();FORM.d.type=el.dataset.v;const cs=catsFor(FORM.d.type);if(!cs.includes(FORM.d.cat))FORM.d.cat=cs[0];FORM.el.querySelector('#txf').innerHTML=txFormBody(FORM.d);FORM.el.querySelector('.sh-h h2').textContent=FORM.x?'Edit transaction':FORM.d.type==='transfer'?'Transfer money':'Add transaction'};
A.fCat=el=>{FORM.d.cat=el.dataset.v;FORM.el.querySelectorAll('.catb').forEach(b=>b.classList.toggle('on',b.dataset.v===FORM.d.cat))};
A.txSave=()=>txSave();
A.txEdit=el=>{const x=byId(S.txs,el.dataset.id);closeSheets();txForm(x)};
A.txConfirm=el=>{const x=byId(S.txs,el.dataset.id);x.review=false;reopenTx(x.id);toast('Category confirmed')};
A.txCat=el=>{const x=byId(S.txs,el.dataset.id);if(x.type==='transfer'||x.type==='adjust'){toast("Transfers don't use categories",'info');return}
 sheet('Change category',`<div class="catgrid">${catsFor(x.type).map(k=>`<button class="catb ${x.cat===k?'on':''}" data-a="txCatSet" data-id="${x.id}" data-v="${k}" style="--c:${CATS[k].c}">${ic(CATS[k].i,18)}<small>${CATS[k].n}</small></button>`).join('')}</div>`)};
A.txCatSet=el=>{const x=byId(S.txs,el.dataset.id);x.cat=el.dataset.v;x.review=false;reopenTx(x.id);toast(`Moved to ${CATS[x.cat].n}`)};
A.txWallet=el=>{const x=byId(S.txs,el.dataset.id);sheet(x.type==='transfer'?'Change source wallet':'Change wallet',`<div class="list">${S.wallets.filter(w=>!w.arch).map(w=>`<button class="row" data-a="txWalletSet" data-id="${x.id}" data-v="${w.id}"><span class="cic" style="--c:${w.c}">${ic(WIC[w.ty]||'wallet',18)}</span><span class="rm"><b>${esc(w.n)}</b><small>${rp(wbal(w))}</small></span>${x.w===w.id?ic('check',20):''}</button>`).join('')}</div>`)};
A.txWalletSet=el=>{const x=byId(S.txs,el.dataset.id),v=el.dataset.v;if(x.type==='transfer'&&x.to===v){toast("Source and destination can't match",'err');return}applyTx(x,-1);x.w=v;applyTx(x);reopenTx(x.id);toast(`Wallet changed to ${W(v).n}`)};
A.txNote=el=>{const x=byId(S.txs,el.dataset.id);sheet('Note',fld('Note',`<textarea id="nNote" rows="4" maxlength="200" placeholder="e.g. Lunch with the design team">${esc(x.note)}</textarea>`,{hint:'Up to 200 characters'}),{focus:1,foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="txNoteSave" data-id="${x.id}">Save note</button>`})};
A.txNoteSave=el=>{const x=byId(S.txs,el.dataset.id);x.note=val(topSheet(),'nNote').trim();reopenTx(x.id);toast(x.note?'Note saved':'Note removed')};
A.txSrc=el=>{const x=byId(S.txs,el.dataset.id),w=W(x.w),d=P(x.t),bank=w?.ty==='ewallet'?'ShopeePay <no-reply@shopee.co.id>':'BCA <bca@bca.co.id>';
 sheet('Transaction source',x.src==='auto'?`<p class="sub" style="margin-top:0">Parsed from this email (mock):</p><section class="card" style="box-shadow:none;font-size:14px"><div class="kv"><div><span>From</span><b>${esc(bank)}</b></div><div><span>Subject</span><b>${w?.ty==='ewallet'?'Pembayaran Berhasil':'Internet Transaction Journal'}</b></div><div><span>Received</span><b>${fDs(d)} · ${fT(d)}</b></div></div><p style="background:var(--card2);padding:12px;border-radius:12px;margin:10px 0 0;font-size:13.5px;line-height:1.6">Transaksi <mark>${esc(x.name.toUpperCase())}</mark> sebesar <mark>Rp ${nf.format(x.amt)},00</mark> pada ${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()} ${fT(d)} WIB berhasil.</p></section><div class="g2" style="margin-top:12px"><div class="tile"><small>Parser confidence</small><b>${x.review?'71%':'98%'}</b></div><div class="tile"><small>Matched rule</small><b>${w?.ty==='ewallet'?'ShopeePay payment':'BCA debit'}</b></div></div>`:`<section class="card" style="box-shadow:none">${empty('edit','Added manually','You entered this transaction yourself. No email is linked.')}</section>`)};
A.txDel=el=>{const x=byId(S.txs,el.dataset.id);confirmD('Delete transaction?',`${esc(x.name)} · ${rp(x.amt,{show:1})} will be removed and wallet balances restored.`,()=>{applyTx(x,-1);S.txs=S.txs.filter(t=>t!==x);closeSheets();render();toast('Transaction deleted','ok',{l:'Undo',fn:()=>{S.txs.push(x);applyTx(x);render()}})})};
A.filters=()=>sheet('Filter transactions',`<div id="fbody">${filterBody()}</div>`,{foot:`<button class="btn ghost" data-a="fclear">Reset</button><button class="btn pri" data-a="closeSheet">Show results</button>`});
A.fset=el=>{ui.f[el.dataset.k]=el.dataset.v;const fb=$('#fbody');if(fb)fb.innerHTML=filterBody();render()};
A.fclear=()=>{ui.f={q:'',date:'all',wallet:'all',cat:'all',type:'all',sort:ui.f.sort};const fb=$('#fbody');if(fb)fb.innerHTML=filterBody();render()};
A.sortS=()=>sheet('Sort by',`<div class="list">${[['new','Newest first'],['old','Oldest first'],['high','Highest amount'],['low','Lowest amount']].map(([k,l])=>`<button class="row" data-a="sortSet" data-v="${k}"><span class="rm"><b>${l}</b></span>${ui.f.sort===k?ic('check',20):''}</button>`).join('')}</div>`);
A.sortSet=el=>{ui.f.sort=el.dataset.v;closeSheet();render()};

/* wallets */
A.wallet=el=>{const w=W(el.dataset.id);openPage(()=>W(w.id)?.n||'Wallet',()=>walletPage(w.id))};
A.toggleArch=()=>{ui.showArch=!ui.showArch;render()};
A.unarch=el=>{W(el.dataset.id).arch=false;render();toast('Wallet restored')};
A.walletForm=el=>{const w=el.dataset.id?W(el.dataset.id):null;const cols=['#1F5FAF','#EE4D2D','#4F8A5B','#0B5D45','#7A5AF8','#C9952B','#D94B4B','#56688F'];
 sheet(w?'Edit wallet':'Add wallet',`<form data-f="none">${fld('Wallet name',`<input id="wN" value="${esc(w?.n||'')}" placeholder="e.g. Jago, GoPay, Mandiri" maxlength="30">`)}
 <div class="g2">${fld('Type',selIn('wTy',[['bank','Bank account'],['ewallet','E-wallet'],['cash','Cash'],['savings','Savings'],['invest','Investment']],w?.ty||'bank',w?.id==='inv'?'disabled':''))}${fld('Purpose',selIn('wK',[['spend','Spending'],['protect','Protected savings'],['invest','Investment']],w?.k||'spend',w?.id==='inv'?'disabled':''))}</div>
 ${fld('Account label',`<input id="wNo" value="${esc(w?.no||'')}" placeholder="e.g. •••• 1234" maxlength="40">`)}
 ${w?'':fld('Opening balance',amtIn('wBal',0))}
 <div class="fld"><span>Colour</span><div class="chips wrap" id="wCol">${cols.map(c=>`<button type="button" class="chip ${(w?.c||cols[0])===c?'on':''}" data-a="pickCol" data-v="${c}" style="width:40px;padding:0;justify-content:center"><i style="width:18px;height:18px;border-radius:9px;background:${c}"></i></button>`).join('')}</div></div></form>`,
 {focus:!w,foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="walletSave" data-id="${w?.id||''}">${w?'Save':'Add wallet'}</button>`})};
A.pickCol=el=>{el.parentElement.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',c===el))};
A.walletSave=el=>{const r=topSheet();fClear(r);const n=val(r,'wN').trim();const col=r.querySelector('#wCol .chip.on')?.dataset.v||'#1F5FAF';
 if(!n){fErr(r,'wN','Give the wallet a name');return}if(S.wallets.some(w=>w.n.toLowerCase()===n.toLowerCase()&&w.id!==el.dataset.id)){fErr(r,'wN','You already have a wallet with this name');return}
 if(el.dataset.id){const w=W(el.dataset.id);Object.assign(w,{n,no:val(r,'wNo').trim(),c:col});if(w.id!=='inv'){w.ty=val(r,'wTy');w.k=val(r,'wK')}closeSheet();render();toast('Wallet updated')}
 else{const bal=num(val(r,'wBal'));const ty=val(r,'wTy');const w={id:'w'+uid(),n,ty:ty==='invest'?'savings':ty,k:val(r,'wK')==='invest'?'protect':val(r,'wK'),bal:0,c:col,no:val(r,'wNo').trim()};S.wallets.push(w);if(bal)addTx({type:'adjust',amt:bal,w:w.id,cat:'adjust',name:'Opening balance'});closeSheet();render();toast(`${n} added`)}};
A.adjust=el=>{const w=W(el.dataset.id);sheet('Adjust balance',`<p class="sub" style="margin-top:0">Set what ${esc(w.n)} actually holds. The difference is recorded as an adjustment, not income or spending.</p><div class="tile" style="margin-bottom:14px"><small>Current ${w.id==='inv'?'uninvested cash':'balance'}</small><b>${rp(w.bal,{show:1})}</b></div>${fld('New balance',amtIn('adjV',w.bal),{cls:'big'})}`,{foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="adjustSave" data-id="${w.id}">Update balance</button>`})};
A.adjustSave=el=>{const w=W(el.dataset.id),r=topSheet(),raw=val(r,'adjV');if(raw.trim()===''){fErr(r,'adjV','Enter the new balance');return}const v=num(raw),d=v-w.bal;if(!d){closeSheet();toast('Balance unchanged','info');return}addTx({type:'adjust',amt:d,w:w.id,cat:'adjust',name:'Balance adjustment'});closeSheet();render();toast(`Balance set to ${rp(v,{show:1})}`)};
A.archWallet=el=>{const w=W(el.dataset.id);if(w.id==='inv'){toast('The investment wallet is linked to your portfolio','info');return}if(S.set.defW===w.id){toast('Choose another default wallet first (Settings)','err');return}
 confirmD(`Archive ${esc(w.n)}?`,w.bal?`It still holds ${rp(w.bal,{show:1})}. Archived wallets are hidden and excluded from totals.`:'It will be hidden and excluded from totals. You can restore it anytime.',()=>{w.arch=true;ui.pages.pop();renderPages();render();toast('Wallet archived','ok',{l:'Undo',fn:()=>{w.arch=false;render()}})},{ok:'Archive'})};

/* sync */
A.syncNow=()=>{if(ui.syncing)return;if(!S.sync.connected){toast('Connect Gmail to sync','err');goTo('activity','sync');return}
 ui.syncing=true;render();const t0=Date.now();
 setTimeout(()=>{ui.syncing=false;const s=S.sync;const batch=SYNCPOOL.slice(s.pool,s.pool+2);s.pool+=batch.length;
  batch.forEach((p,i)=>addTx({name:p.name,cat:p.cat,w:p.w,type:'expense',amt:p.amt,src:'auto',t:isoT(new Date(NOW.getTime()-(batch.length-i)*9*6e4))}));
  s.imported+=batch.length;s.last=isoT(NOW);s.hist.unshift({at:isoT(NOW),n:batch.length,f:0,st:'ok',ms:Date.now()-t0});
  render();if(batch.length){toast(`Imported ${batch.length} new transaction${batch.length>1?'s':''} from Gmail`);notify('tx',`${batch.length} transaction${batch.length>1?'s':''} synced`,batch.map(p=>`${p.name} ${rp(p.amt,{show:1})}`).join(' · '),{tab:'activity',sub:'tx'});render()}
  else toast('Everything is up to date','info')},1700)};
A.gmailConnect=el=>{const re=el?.dataset.re;sheet(re?'Reconnect Gmail':'Connect Gmail',`<div style="text-align:center;display:grid;justify-items:center;gap:8px"><span class="cic lg" style="--c:#D93025">${ic('mail',26)}</span><p class="sub" style="margin:0">Compound will request <b>read-only</b> access, limited to these senders:</p></div><div class="list" style="margin:12px 0">${['bca@bca.co.id · BCA','no-reply@shopee.co.id · ShopeePay','info@gojek.com · Gojek'].map(s=>`<div class="row"><span class="cic" style="--c:var(--pos)">${ic('check',18)}</span><span class="rm"><b>${s}</b></span></div>`).join('')}</div><p class="note">${ic('lock',14)}<span>Compound never sends email or reads personal messages. This prototype simulates the Google sign-in.</span></p>`,{foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="gmailGo" id="gGo">Continue with Google</button>`})};
A.gmailGo=el=>{el.disabled=true;el.innerHTML='<i class="spin"></i>Connecting…';setTimeout(()=>{S.sync.connected=true;S.sync.last=isoT(NOW);closeSheets();render();if(ui.pages.length)renderPages();toast('Gmail connected');notify('sync','Gmail connected','Automatic sync runs every hour.',{tab:'activity',sub:'sync'},false);render()},1300)};
A.syncDetail=el=>{const h=S.sync.hist[+el.dataset.i];const st={ok:'Success',partial:'Partial',error:'Failed'}[h.st];
 sheet('Sync details',`<section class="card ${h.st==='error'?'errbox':h.st==='partial'?'warnbox':'okbox'}" style="padding:2px 16px;box-shadow:none"><div class="kv"><div><span>Status</span><b>${st}</b></div><div><span>Started</span><b>${fDs(P(h.at))} · ${fT(P(h.at))}</b></div><div><span>Duration</span><b>${(h.ms/1000).toFixed(1).replace('.',',')} s</b></div><div><span>Emails scanned</span><b>${h.n+h.f+3}</b></div><div><span>Imported</span><b>${h.n}</b></div><div><span>Failed to parse</span><b>${h.f}</b></div></div></section>${h.err?`<p class="note neg">${ic('alert',14)}<span>${esc(h.err)}. Compound retried automatically on the next run.</span></p>`:''}`)};
A.reviewNext=()=>{if(S.sync.failed.length)A.fixFailed({dataset:{id:S.sync.failed[0].id}});else{const x=S.txs.find(t=>t.review);if(x)openTx(x.id)}};
A.fixFailed=el=>{const f=byId(S.sync.failed,el.dataset.id);if(!f)return;
 sheet('Review failed email',`<section class="card errbox" style="box-shadow:none;margin-bottom:14px"><span class="lbl">${esc(f.from)} · ${fDs(P(f.at))}</span><b style="display:block;margin:2px 0 6px">${esc(f.subj)}</b><p style="margin:0;font-size:13.5px;background:var(--card);padding:10px;border-radius:10px">${esc(f.snip)}</p><p class="note" style="margin:8px 0 0">${ic('alert',14)}<span>Merchant name was cut off, so the parser couldn't match it.</span></p></section>
 ${fld('Merchant',`<input id="ffN" value="${esc(f.name)}" maxlength="60">`)}<div class="g2">${fld('Amount',amtIn('ffA',f.amt))}${fld('Category',selIn('ffC',catsFor('expense').map(k=>[k,CATS[k].n]),f.guess))}</div>${fld('Wallet',selIn('ffW',S.wallets.filter(w=>!w.arch).map(w=>[w.id,w.n]),f.w))}`,
 {foot:`<button class="btn danger" data-a="ffDismiss" data-id="${f.id}">Dismiss</button><button class="btn pri" data-a="ffImport" data-id="${f.id}">Import transaction</button>`})};
A.ffImport=el=>{const r=topSheet(),f=byId(S.sync.failed,el.dataset.id);fClear(r);const n=val(r,'ffN').trim(),a=num(val(r,'ffA'));if(!n){fErr(r,'ffN','Enter the merchant');return}if(!a){fErr(r,'ffA','Enter the amount');return}
 addTx({name:n,amt:a,cat:val(r,'ffC'),w:val(r,'ffW'),type:'expense',src:'auto',t:f.at});S.sync.failed=S.sync.failed.filter(x=>x!==f);S.sync.imported++;closeSheet();render();toast('Imported from email')};
A.ffDismiss=el=>{confirmD('Dismiss this email?','It will be ignored and no transaction is created.',()=>{S.sync.failed=S.sync.failed.filter(x=>x.id!==el.dataset.id);closeSheet();render();toast('Email dismissed')},{ok:'Dismiss'})};

/* budget */
A.editBudget=()=>{const cs=sum(Object.values(S.budget.cats));sheet('Monthly budget',`${fld('Monthly living spending limit',amtIn('bM',S.budget.monthly),{cls:'big',hint:`Category budgets currently add up to ${rp(cs,{show:1})}`})}<p class="note">${ic('info',14)}<span>Daily allowance = remaining budget ÷ days left until payday.</span></p>`,{foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="budSave">Save</button>`})};
A.budSave=()=>{const r=topSheet(),v=num(val(r,'bM'));fClear(r);if(v<100000){fErr(r,'bM','Set at least Rp100.000');return}S.budget.monthly=v;closeSheet();render();if(ui.pages.length)renderPages();toast(`Monthly budget set to ${rp(v,{show:1})}`)};
A.catBud=el=>{const k=el.dataset.k,ex=k&&k in S.budget.cats;const free=catsFor('expense').filter(c=>CATS[c].g==='living'&&!(c in S.budget.cats));
 if(!k&&!free.length){toast('Every living category already has a budget','info');return}
 sheet(ex?`${CATS[k].n} budget`:'Add category budget',`${ex?'':fld('Category',selIn('cbK',(k?[k]:free).map(c=>[c,CATS[c].n]),k||free[0]))}${fld('Monthly limit',amtIn('cbV',ex?S.budget.cats[k]:0),{cls:'big'})}${ex?`<div class="tile"><small>Spent this cycle</small><b>${rp(m.byCat[k]||0)}</b></div>`:''}`,
 {focus:1,foot:`${ex?`<button class="btn danger" data-a="catBudDel" data-k="${k}">Remove</button>`:'<button class="btn ghost" data-a="closeSheet">Cancel</button>'}<button class="btn pri" data-a="catBudSave" data-k="${ex?k:''}">Save</button>`})};
A.catBudSave=el=>{const r=topSheet(),k=el.dataset.k||val(r,'cbK'),v=num(val(r,'cbV'));fClear(r);if(!v){fErr(r,'cbV','Enter a limit above Rp0');return}S.budget.cats[k]=v;closeSheet();render();toast(`${CATS[k].n}: ${rp(v,{show:1})}/month`)};
A.catBudDel=el=>{const k=el.dataset.k;confirmD(`Remove ${CATS[k].n} budget?`,'Spending in this category still counts toward your monthly limit.',()=>{delete S.budget.cats[k];closeSheet();render();toast('Category budget removed')},{ok:'Remove'})};
A.cycleS=()=>sheet('Budget cycle',`<div class="list">${[['payday',`Payday cycle`,`${S.set.payday}th to ${S.set.payday-1}th — matches when salary arrives`],['calendar','Calendar month','1st to the last day of the month']].map(([k,l,s])=>`<button class="row" data-a="cycleSet" data-v="${k}"><span class="rm"><b>${l}</b><small>${s}</small></span>${S.set.cycle===k?ic('check',20):''}</button>`).join('')}</div>`);
A.cycleSet=el=>{S.set.cycle=el.dataset.v;closeSheet();render();toast(el.dataset.v==='payday'?'Budget follows your payday':'Budget follows the calendar month')};
A.budHist=()=>{const rows=[...BUDH,[MON[NOW.getMonth()]+' (now)',m.living]];const mx=Math.max(...rows.map(r=>r[1]),S.budget.monthly);
 sheet('Budget history',`<p class="sub" style="margin-top:0">Living spend per cycle against the ${rp(S.budget.monthly)} limit.</p>${rows.map(([l,v])=>`<div style="margin:12px 0"><div style="display:flex;justify-content:space-between;font-size:14.5px"><span>${l}</span><b class="${v>S.budget.monthly?'neg':''}">${rp(v)}</b></div><div class="bar" style="height:10px"><i class="${v>S.budget.monthly?'neg':''}" style="width:${v/mx*100}%"></i><span class="mk" style="left:${S.budget.monthly/mx*100}%"></span></div></div>`).join('')}<p class="note">${ic('info',14)}<span>2 of the last 5 cycles went over. Average ${rp(sum(BUDH,r=>r[1])/BUDH.length)}.</span></p>`)};

/* payday */
A.bonusSet=el=>{S.alloc.bonus=+el.dataset.v;S.alloc.confirmed=null;render()};
A.tplS=()=>{const all=[...TEMPLATES,...S.alloc.templates];sheet('Allocation templates',`<div class="list">${all.map(t=>`<button class="row" data-a="tplApply" data-id="${t.id}"><span class="rm"><b>${esc(t.n)}</b><small>${ALLOC.map(([k,l])=>`${l.split(' ')[0]} ${String(t.p[k]).replace('.',',')}%`).join(' · ')}</small></span>${ic('chev',18)}</button>`).join('')}</div>`)};
A.tplApply=el=>{const t=[...TEMPLATES,...S.alloc.templates].find(x=>x.id===el.dataset.id);applyTpl(t.p);closeSheet();render();toast(`Applied “${t.n}”`)};
A.tplSave=()=>sheet('Save as template',fld('Template name',`<input id="tplN" placeholder="e.g. Bonus month" maxlength="30">`),{focus:1,foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="tplSaveGo">Save template</button>`});
A.tplSaveGo=()=>{const r=topSheet(),n=val(r,'tplN').trim();if(!n){fErr(r,'tplN','Name your template');return}const tot=allocTot();const p={};ALLOC.forEach(([k])=>p[k]=Math.round(S.alloc.rows[k]/tot*1000)/10);S.alloc.templates.push({id:'u'+uid(),n,p});closeSheet();toast(`Template “${n}” saved`)};
A.allocNew=()=>confirmD('Start a new plan?','Your current amounts will be replaced by the Balanced template.',()=>{S.alloc.bonus=0;applyTpl(TEMPLATES[0].p);render();toast('New plan created')},{ok:'Start new',danger:false});
A.allocConfirm=()=>{const un=allocTot()-allocUsed();if(un>0){toast(`Assign the remaining ${rp(un,{show:1})} first`,'err');return}if(un<0){toast(`Over-allocated by ${rp(-un,{show:1})}`,'err');return}
 const pd=nextPayday();confirmD('Confirm allocation?',`On ${fD(pd)} Compound will remind you to move ${rp(S.alloc.rows.ef,{show:1})} to Emergency fund and ${rp(S.alloc.rows.inv,{show:1})} to Investment.`,()=>{S.alloc.confirmed=`for ${fDs(pd)} payday on ${fDs(NOW)}`;notify('salary','Allocation plan confirmed',`${rp(allocTot(),{show:1})} assigned for ${fDs(pd)}.`,{tab:'plan',sub:'payday'});render();toast('Allocation confirmed')},{ok:'Confirm',danger:false})};

/* bills */
A.billF=el=>{ui.billF=el.dataset.v;render()};
A.billRem=el=>{const b=byId(S.bills,el.dataset.id);b.rem=!b.rem;render();toast(b.rem?`Reminder on — 1 day before ${b.n}`:'Reminder off','info')};
A.billPaid=el=>{const b=byId(S.bills,el.dataset.id);confirmD(`Mark ${esc(b.n)} as paid?`,`${rp(b.amt,{show:1})} is recorded as an expense from ${esc(W(b.w)?.n||'')}. Next due date moves forward a month.`,()=>{
 addTx({type:'expense',amt:b.amt,w:b.w,cat:b.cat,name:b.total?`${b.n} ${b.total-b.left+1}/${b.total}`:b.n});
 const d=P(b.next);b.next=isoD(new Date(d.getFullYear(),d.getMonth()+1,d.getDate()));if(b.left){b.left--;if(!b.left)b.done=true}
 render();toast(b.done?`${b.n} fully paid off`:`${b.n} paid · next ${fDs(P(b.next))}`)},{ok:'Mark paid',danger:false})};
A.billForm=el=>{const b=el.dataset.id?byId(S.bills,el.dataset.id):null;
 sheet(b?'Edit recurring expense':'Add recurring expense',`${fld('Name',`<input id="bN" value="${esc(b?.n||'')}" placeholder="e.g. Biznet internet" maxlength="40">`)}${fld('Amount per month',amtIn('bA',b?.amt||0),{cls:'big'})}
 <div class="g2">${fld('Type',selIn('bT',Object.entries(BILLTY),b?.ty||'bill','data-c="billTy"'))}${fld('Category',selIn('bC',['rent','bills','subs','debt','health','trans','other'].map(k=>[k,CATS[k].n]),b?.cat||'bills'))}</div>
 <div class="g2">${fld('Pay from',selIn('bW',S.wallets.filter(w=>!w.arch).map(w=>[w.id,w.n]),b?.w||'bca'))}${fld('Next due date',`<input type="date" id="bD" value="${b?.next||isoD(new Date(NOW.getTime()+7*DAY))}">`)}</div>
 <div class="g2" id="bInst" style="display:${(b?.ty==='inst'||b?.ty==='paylater')?'grid':'none'}">${fld('Total payments',`<input id="bTot" inputmode="numeric" value="${b?.total||12}">`)}${fld('Payments left',`<input id="bLeft" inputmode="numeric" value="${b?.left||12}">`)}</div>
 <div class="row" style="border:0"><span class="rm"><b>Payment reminder</b><small>Notify 1 day before</small></span>${sw(b?b.rem:true,'swTog','id="bR"')}</div>`,
 {foot:`${b?`<button class="btn danger" data-a="billDel" data-id="${b.id}">Delete</button>`:'<button class="btn ghost" data-a="closeSheet">Cancel</button>'}<button class="btn pri" data-a="billSave" data-id="${b?.id||''}">Save</button>`})};
A.swTog=el=>{el.classList.toggle('on');el.setAttribute('aria-checked',el.classList.contains('on'))};
A.billSave=el=>{const r=topSheet();fClear(r);const n=val(r,'bN').trim(),a=num(val(r,'bA')),ty=val(r,'bT'),d=val(r,'bD');let ok=true;
 if(!n){fErr(r,'bN','Enter a name');ok=false}if(!a){fErr(r,'bA','Enter the amount');ok=false}if(!d){fErr(r,'bD','Pick the next due date');ok=false}
 const inst=ty==='inst'||ty==='paylater',tot=num(val(r,'bTot')),left=num(val(r,'bLeft'));if(inst&&(!tot||!left||left>tot)){fErr(r,'bLeft','Payments left must be between 1 and the total');ok=false}
 if(!ok)return;const o={n,amt:a,ty,cat:val(r,'bC'),w:val(r,'bW'),next:d,rem:r.querySelector('#bR').classList.contains('on'),total:inst?tot:undefined,left:inst?left:undefined,done:false};
 if(el.dataset.id)Object.assign(byId(S.bills,el.dataset.id),o);else S.bills.push({id:'b'+uid(),...o});closeSheet();render();toast(el.dataset.id?'Recurring expense updated':`${n} added`)};
A.billDel=el=>{confirmD('Delete this recurring expense?','Past transactions stay in your history.',()=>{S.bills=S.bills.filter(b=>b.id!==el.dataset.id);closeSheet();render();toast('Recurring expense deleted')})};
ui.calM=0;
function calBody(){const base=new Date(NOW.getFullYear(),NOW.getMonth()+ui.calM,1),y=base.getFullYear(),mo=base.getMonth(),dim=new Date(y,mo+1,0).getDate(),first=(base.getDay()+6)%7;
 const due={};S.bills.filter(b=>!b.done).forEach(b=>{const n=P(b.next);for(let k=0;k<3;k++){const d=new Date(n.getFullYear(),n.getMonth()+k,n.getDate());if(d.getFullYear()===y&&d.getMonth()===mo)(due[d.getDate()]=due[d.getDate()]||[]).push(b)}});
 const paid={};S.txs.forEach(x=>{const d=P(x.t);if(x.type==='expense'&&CATS[x.cat]?.g==='mandatory'&&d.getFullYear()===y&&d.getMonth()===mo)(paid[d.getDate()]=paid[d.getDate()]||[]).push(x)});
 const sel=ui.calSel&&ui.calSel.m===ui.calM?ui.calSel.d:null;let g='';
 for(let i=0;i<first;i++)g+='<button class="blank" tabindex="-1" aria-hidden="true"></button>';
 for(let d=1;d<=dim;d++){const td=ui.calM===0&&d===NOW.getDate();g+=`<button class="${td?'td':''} ${due[d]?'has':paid[d]?'has pd':''} ${sel===d?'sel':''}" data-a="calDay" data-v="${d}" aria-label="${d} ${MON[mo]}${due[d]?', '+due[d].length+' due':''}">${d}</button>`}
 const dl=sel?[...(due[sel]||[]).map(b=>`<div class="row"><span class="cic" style="--c:var(--warn)">${ic('clock',18)}</span><span class="rm"><b>${esc(b.n)}</b><small>Due · ${BILLTY[b.ty]}</small></span><span class="rr"><b>${rp(b.amt)}</b></span></div>`),...(paid[sel]||[]).map(x=>`<div class="row"><span class="cic" style="--c:var(--pos)">${ic('check',18)}</span><span class="rm"><b>${esc(x.name)}</b><small>Paid</small></span><span class="rr"><b>${rp(x.amt)}</b></span></div>`)].join(''):'';
 const mtot=sum(Object.values(due).flat(),b=>b.amt);
 return `<div class="ch"><button class="ib" data-a="calNav" data-v="-1" aria-label="Previous month">${ic('back')}</button><h3>${MON[mo]} ${y}</h3><button class="ib" data-a="calNav" data-v="1" aria-label="Next month">${ic('chev')}</button></div>
 <div class="cal">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<span class="dh">${d}</span>`).join('')}${g}</div>
 <div class="lg" style="margin:10px 0"><span><i style="background:var(--warn)"></i>Due</span><span><i style="background:var(--pos)"></i>Paid</span><span>Due this month <b style="color:var(--ink)">${rp(mtot)}</b></span></div>
 ${sel?`<div class="list">${dl||`<p class="sub">Nothing on ${sel} ${MON[mo]}.</p>`}</div>`:'<p class="sub">Tap a day to see payments.</p>'}`}
A.calS=()=>{ui.calM=0;ui.calSel=null;sheet('Payment calendar',`<div id="calB">${calBody()}</div>`)};
A.calNav=el=>{ui.calM=clamp(ui.calM+ +el.dataset.v,-2,6);ui.calSel=null;$('#calB').innerHTML=calBody()};
A.calDay=el=>{ui.calSel={m:ui.calM,d:+el.dataset.v};$('#calB').innerHTML=calBody()};

/* afford */
function affGrab(){const r=$('#main');if(!r.querySelector('#afName'))return;S.afford={name:val(r,'afName'),price:num(val(r,'afPrice')),cat:val(r,'afCat'),date:val(r,'afDate')||isoD(NOW)}}
A.affCalc=()=>{affGrab();const r=$('#main');fClear(r);if(!S.afford.price){fErr(r,'afPrice','Enter the purchase price');return}
 const box=$('#affres');box.innerHTML=`<section class="card" aria-busy="true"><div style="display:flex;gap:10px;align-items:center" class="lbl"><i class="spin"></i>Checking balances, bills and goals…</div><div class="skel" style="width:60%;margin:14px 0 10px"></div><div class="skel" style="width:90%"></div></section>`;
 setTimeout(()=>{ui.affDone=true;box.innerHTML=affordRes();save()},500)};
A.affReset=()=>{S.afford={name:'',price:0,cat:'shop',date:isoD(NOW)};ui.affDone=false;render();toast('Simulation reset','info')};
A.wishSave=()=>{const a=S.afford,r=affordCalc(a);S.wish.unshift({id:'w'+uid(),name:a.name||'Untitled purchase',price:a.price,cat:a.cat,date:a.date,st:r.status});render();toast('Saved to wishlist')};
A.wishLoad=el=>{const w=byId(S.wish,el.dataset.id);S.afford={name:w.name,price:w.price,cat:w.cat,date:w.date<isoD(NOW)?isoD(NOW):w.date};ui.affDone=true;render();window.scrollTo(0,0)};
A.wishDel=el=>{const w=byId(S.wish,el.dataset.id);S.wish=S.wish.filter(x=>x!==w);render();toast('Removed from wishlist','ok',{l:'Undo',fn:()=>{S.wish.unshift(w);render()}})};
A.affRecord=()=>{const a=S.afford;txForm(null,{type:'expense',amt:a.price,cat:a.cat,name:a.name,t:(a.date||isoD(NOW))+'T'+fT(NOW),after:()=>{S.wish=S.wish.filter(w=>w.name!==a.name);render()}})};

/* wealth */
A.nwR=el=>{ui.nwRange=el.dataset.v;render()};
A.nwHist=()=>{const all=nwSeries();sheet('Wealth history',`<div class="list">${all.map((v,i)=>({v,i})).reverse().map(({v,i})=>`<div class="row"><span class="rm"><b>${MON[i]} 2026</b><small>${i===all.length-1?'Today':'Month end'}</small></span><span class="rr"><b>${rp(v)}</b><small class="${i&&v-all[i-1]<0?'neg':'pos'}">${i?rp(v-all[i-1],{sign:1}):'—'}</small></span></div>`).join('')}</div><p class="note">${ic('info',14)}<span>Net worth grew ${rp(all[all.length-1]-all[0])} since January (sample history).</span></p>`)};
A.assetsS=()=>sheet('Asset breakdown',`<div class="list">${S.wallets.filter(w=>!w.arch&&w.id!=='inv').map(w=>`<div class="row"><span class="cic" style="--c:${w.c}">${ic(WIC[w.ty]||'wallet',18)}</span><span class="rm"><b>${esc(w.n)}</b><small>${KIND[w.k]}</small></span><span class="rr"><b>${rp(w.bal)}</b></span></div>`).join('')}${S.holdings.map(h=>`<div class="row"><span class="cic" style="--c:${ASSET[h.ty].c}">${ic(ASSET[h.ty].i,18)}</span><span class="rm"><b>${esc(h.n)}</b><small>${ASSET[h.ty].n}</small></span><span class="rr"><b>${rp(h.val)}</b></span></div>`).join('')}${W('inv').bal?`<div class="row"><span class="cic" style="--c:#7A5AF8">${ic('trend',18)}</span><span class="rm"><b>Uninvested cash</b><small>Investment wallet</small></span><span class="rr"><b>${rp(W('inv').bal)}</b></span></div>`:''}</div><div class="tile" style="margin-top:12px"><small>Total assets</small><b>${rp(m.assets)}</b></div>`);
A.liabS=()=>{const L=S.bills.filter(b=>b.left>0&&(b.ty==='inst'||b.ty==='paylater'));sheet('Liabilities',L.length?`<div class="list">${L.map(b=>`<div class="row"><span class="cic" style="--c:${CATS.debt.c}">${ic('card',18)}</span><span class="rm" style="gap:4px"><b>${esc(b.n)}</b><small>${b.left} of ${b.total} payments left · ${rp(b.amt)}/month</small>${barH((b.total-b.left)/b.total)}</span><span class="rr"><b>${rp(b.amt*b.left)}</b></span></div>`).join('')}</div><div class="tile" style="margin-top:12px"><small>Total liabilities</small><b>${rp(m.liab)}</b></div>`:empty('check','Debt-free','No installments or paylater balances.'))};
A.donut=el=>{const i=+el.dataset.i;ui.donut=ui.donut===i?-1:i;render()};
A.goal=el=>{const id=el.dataset.id;openPage(()=>byId(S.goals,id)?.n||'Goal',()=>goalPage(id))};
A.goalForm=el=>{const g=el.dataset.id?byId(S.goals,el.dataset.id):null;const icons=['flag','shield','map','house','gift','briefcase','heart','target'];
 sheet(g?'Edit goal':'Create goal',`${fld('Goal name',`<input id="gN" value="${esc(g?.n||'')}" placeholder="e.g. Wedding fund" maxlength="40">`)}${fld('Target amount',amtIn('gT',g?.tgt||0),{cls:'big'})}
 <div class="g2">${g?.link?'':fld('Saved so far',amtIn('gC',g?.cur||0))}${fld('Monthly contribution',amtIn('gM',g?.mo||0))}</div>${fld('Expected annual return (%)',`<input id="gR" inputmode="decimal" value="${g?.r??0}">`,{hint:'0% for cash savings, 4–6% for money market or bonds'})}
 <div class="fld"><span>Icon</span><div class="chips wrap" id="gI">${icons.map(i=>`<button type="button" class="chip ${(g?.ic||'flag')===i?'on':''}" data-a="pickCol" data-v="${i}" style="width:44px;padding:0;justify-content:center" aria-label="${i}">${ic(i,18)}</button>`).join('')}</div></div>${g?.link?`<p class="note">${ic('info',14)}<span>Current amount follows ${g.link==='nw'?'your net worth':'the Emergency fund wallet'} automatically.</span></p>`:''}`,
 {focus:!g,foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="goalSave" data-id="${g?.id||''}">${g?'Save goal':'Create goal'}</button>`})};
A.goalSave=el=>{const r=topSheet();fClear(r);const n=val(r,'gN').trim(),t=num(val(r,'gT')),mo=num(val(r,'gM')),rr=parseFloat(String(val(r,'gR')).replace(',','.'))||0,icn=r.querySelector('#gI .chip.on')?.dataset.v||'flag';let ok=true;
 if(!n){fErr(r,'gN','Name your goal');ok=false}if(!t){fErr(r,'gT','Set a target above Rp0');ok=false}if(rr<0||rr>30){fErr(r,'gR','Use a return between 0 and 30%');ok=false}if(!ok)return;
 if(el.dataset.id){const g=byId(S.goals,el.dataset.id);Object.assign(g,{n,tgt:t,mo,r:rr,ic:icn});if(!g.link)g.cur=num(val(r,'gC'));closeSheet();render();toast('Goal updated')}
 else{S.goals.push({id:'g'+uid(),n,tgt:t,cur:num(val(r,'gC')),mo,r:rr,ic:icn,c:'#2F7FD1',hist:[],log:[]});closeSheet();render();toast(`Goal “${n}” created`)}};
A.goalTarget=el=>{const g=byId(S.goals,el.dataset.id);sheet('Adjust target',`${fld('New target',amtIn('gtV',g.tgt),{cls:'big'})}<div class="chips">${[.8,1.2,1.5,2].map(f=>`<button class="chip" data-a="gtQuick" data-v="${Math.round(g.tgt*f/100000)*100000}">${f<1?'−20%':'+'+Math.round((f-1)*100)+'%'}</button>`).join('')}</div>`,{foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="gtSave" data-id="${g.id}">Save target</button>`})};
A.gtQuick=el=>{topSheet().querySelector('#gtV').value=nf.format(+el.dataset.v)};
A.gtSave=el=>{const g=byId(S.goals,el.dataset.id),v=num(val(topSheet(),'gtV'));if(!v){fErr(topSheet(),'gtV','Enter a target');return}g.tgt=v;closeSheet();render();toast(`Target set to ${rp(v,{show:1})} · est. ${fMY(goalEta(g))}`)};
A.goalProj=el=>{const g=byId(S.goals,el.dataset.id);Object.assign(S.proj,{init:Math.round(gcur(g)),mo:g.mo,r:g.r||0,tgt:g.tgt,yrs:clamp(Math.ceil((monthsTo(gcur(g),g.tgt,g.mo,g.r)??120)/12)+1,1,40)});goTo('wealth','projection');toast(`Projection loaded for ${g.n}`,'info')};
A.goalArch=el=>{const g=byId(S.goals,el.dataset.id);if(g.main&&S.goals.filter(x=>!x.arch).length===1){toast('Keep at least one goal active','err');return}confirmD(`Archive ${esc(g.n)}?`,'It will be hidden from your goals. You can restore it later.',()=>{g.arch=true;ui.pages.pop();renderPages();render();toast('Goal archived')},{ok:'Archive'})};
A.goalUnarch=el=>{byId(S.goals,el.dataset.id).arch=false;render();toast('Goal restored')};
A.contrib=el=>{const g=byId(S.goals,el.dataset.id);const ws=S.wallets.filter(w=>!w.arch&&w.k==='spend');
 sheet(`Contribute to ${g.n}`,`${fld('Amount',amtIn('cA',g.mo),{cls:'big'})}${fld('From wallet',selIn('cW',ws.map(w=>[w.id,`${w.n} · ${rp(w.bal,{show:1})}`]),'bca'))}${g.link==='nw'?fld('Invest into',selIn('cH',S.holdings.map(h=>[h.id,h.n]),'h1')):''}<p class="note">${ic('info',14)}<span>${g.link==='ef'?'Moves money into your Emergency fund wallet.':g.link==='nw'?'Buys into the chosen holding. Net worth already counts this cash, so the goal grows through returns over time.':'Recorded against this goal and moved out of the chosen wallet.'}</span></p>`,
 {focus:1,foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="contribSave" data-id="${g.id}">Add contribution</button>`})};
A.contribSave=el=>{const g=byId(S.goals,el.dataset.id),r=topSheet(),a=num(val(r,'cA')),wid=val(r,'cW'),w=W(wid);fClear(r);if(!a){fErr(r,'cA','Enter an amount');return}if(a>w.bal){fErr(r,'cA',`Only ${rp(w.bal,{show:1})} in ${w.n}`);return}
 if(g.link==='ef')addTx({type:'transfer',amt:a,w:wid,to:'ef',cat:'transfer',name:'To Emergency fund'});
 else if(g.link==='nw'){const h=byId(S.holdings,val(r,'cH'));addTx({type:'transfer',amt:a,w:wid,to:'inv',cat:'transfer',name:`Buy ${h.n}`});W('inv').bal-=a;h.inv+=a;h.val+=a;S.invLog.push({id:'l'+uid(),d:isoD(NOW),h:h.id,k:'buy',amt:a})}
 else{g.cur+=a;w.bal-=a;S.txs.push({id:'t'+uid(),t:isoT(NOW),type:'adjust',amt:-a,w:wid,cat:'adjust',name:`Set aside for ${g.n}`,src:'manual',note:'',to:null})}
 (g.log=g.log||[]).push({d:isoD(NOW),amt:a,from:wid});const before=g.hist?.length||0;const cur=gcur((m=M(),g));milestones(g).forEach(v=>{if(cur>=v&&!(g.hist||[]).some(h=>h[1]===v)){(g.hist=g.hist||[]).push([isoD(NOW).slice(0,7),v])}});
 closeSheet();render();toast(`${rp(a,{show:1})} added to ${g.n}`);if((g.hist?.length||0)>before)notify('milestone',`${g.n}: milestone reached`,`You passed ${rp(g.hist[g.hist.length-1][1],{show:1})}.`,{goal:g.id});render()};
A.holding=el=>{const id=el.dataset.id;openPage(()=>byId(S.holdings,id)?.n||'Holding',()=>holdingPage(id))};
A.invAct=()=>sheet('Record investment activity',`<div class="list">${[['new','plusc','Add investment','New fund, bond or gold'],['buy','plus','Record purchase','Top up an existing holding'],['sell','arrowUp','Record sale','Sell part or all of a holding'],['div','coins','Record dividend','Coupons, dividends, interest'],['upd','sliders','Update asset value','Latest NAV or market price']].map(([k,i,l,s])=>`<button class="row" data-a="invForm" data-k="${k}"><span class="cic" style="--c:var(--brand)">${ic(i,18)}</span><span class="rm"><b>${l}</b><small>${s}</small></span>${ic('chev',18)}</button>`).join('')}</div>`);
A.invForm=el=>{const k=el.dataset.k,hid=el.dataset.id;closeSheets();const ws=S.wallets.filter(w=>!w.arch&&w.id!=='inv');const hSel=fld('Holding',selIn('iH',S.holdings.map(h=>[h.id,`${h.n} · ${rp(h.val,{show:1})}`]),hid||S.holdings[0]?.id));
 if(k!=='new'&&!S.holdings.length){toast('Add an investment first','err');return}
 const T={new:'Add investment',buy:'Record purchase',sell:'Record sale',div:'Record dividend',upd:'Update asset value'}[k];
 const body=k==='new'?`${fld('Name',`<input id="iN" placeholder="e.g. SBR013 Savings Bond" maxlength="50">`)}${fld('Asset type',selIn('iT',Object.entries(ASSET).map(([a,v])=>[a,v.n]),'mm'))}${fld('Amount invested',amtIn('iA',0),{cls:'big'})}${fld('Paid from',selIn('iW',[['inv',`Investment cash · ${rp(W('inv').bal,{show:1})}`],...ws.map(w=>[w.id,`${w.n} · ${rp(w.bal,{show:1})}`])],'bca'))}`
 :k==='upd'?`${hSel}${fld('Current market value',amtIn('iA',0),{cls:'big',hint:'Check your app for the latest NAV'})}`
 :`${hSel}${fld(k==='sell'?'Sale proceeds':k==='div'?'Amount received':'Amount',amtIn('iA',0),{cls:'big'})}${fld(k==='buy'?'Paid from':'Send to',selIn('iW',[...(k==='buy'?[['inv',`Investment cash · ${rp(W('inv').bal,{show:1})}`]]:[]),...ws.map(w=>[w.id,w.n])],'bca'))}`;
 sheet(T,body,{focus:k==='new',foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="invSave" data-k="${k}">Save</button>`})};
A.invSave=el=>{const k=el.dataset.k,r=topSheet();fClear(r);const a=num(val(r,'iA'));if(!a){fErr(r,'iA','Enter an amount');return}
 const wid=val(r,'iW'),d=isoD(NOW);let h=k==='new'?null:byId(S.holdings,val(r,'iH'));
 const fund=amt=>{if(wid==='inv'){if(W('inv').bal<amt){fErr(r,'iA',`Only ${rp(W('inv').bal,{show:1})} uninvested cash`);return false}W('inv').bal-=amt;return true}const w=W(wid);if(w.bal<amt){fErr(r,'iA',`Only ${rp(w.bal,{show:1})} in ${w.n}`);return false}addTx({type:'transfer',amt,w:wid,to:'inv',cat:'transfer',name:`Buy ${h.n}`});W('inv').bal-=amt;return true};
 if(k==='new'){const n=val(r,'iN').trim();if(!n){fErr(r,'iN','Name the investment');return}h={id:'h'+uid(),n,ty:val(r,'iT'),inv:0,val:0,note:'Added manually'};if(!fund(a))return;S.holdings.push(h);h.inv=a;h.val=a;S.invLog.push({id:'l'+uid(),d,h:h.id,k:'buy',amt:a})}
 else if(k==='buy'){if(!fund(a))return;h.inv+=a;h.val+=a;S.invLog.push({id:'l'+uid(),d,h:h.id,k:'buy',amt:a})}
 else if(k==='sell'){if(a>h.val){fErr(r,'iA',`You hold ${rp(h.val,{show:1})}`);return}const basis=h.inv*(a/h.val);S.realized+=a-basis;h.inv-=basis;h.val-=a;W('inv').bal+=a;addTx({type:'transfer',amt:a,w:'inv',to:wid,cat:'transfer',name:`Sell ${h.n}`});S.invLog.push({id:'l'+uid(),d,h:h.id,hn:h.n,k:'sell',amt:a});if(h.val<1){S.holdings=S.holdings.filter(x=>x!==h)}}
 else if(k==='div'){S.realized+=a;addTx({type:'income',amt:a,w:wid,cat:'inc',name:`Dividend · ${h.n}`});S.invLog.push({id:'l'+uid(),d,h:h.id,k:'div',amt:a})}
 else if(k==='upd'){h.val=a;S.invLog.push({id:'l'+uid(),d,h:h.id,k:'upd',amt:a})}
 closeSheet();render();toast({new:'Investment added',buy:'Purchase recorded',sell:'Sale recorded',div:'Dividend recorded',upd:'Value updated'}[k])};
A.projReset=()=>{S.proj={init:Math.round(m.nw/100000)*100000,mo:1780000,inc:S.set.salary,exp:S.budget.monthly+2420000,bonusF:1,addInc:0,r:6,yrs:10,tgt:1e8};render();toast('Simulation reset','info')};
A.scenSave=()=>{const p={...S.proj},r=projCalc(p);S.scen.unshift({id:'s'+uid(),n:`${String(p.r).replace('.',',')}% · ${rpS(p.mo,{show:1})}/mo · ${p.yrs}y`,p,fv:r.mod.fv,hit:r.mod.hit,c:r.mod.contrib});render();toast('Scenario saved')};
A.scenCmp=()=>{const p=S.proj,r=projCalc(p);const rows=[{n:'Current',fv:r.mod.fv,hit:r.mod.hit,c:r.mod.contrib,cur:1},...S.scen];
 sheet('Compare scenarios',S.scen.length?`<div class="list">${rows.map(s=>`<div class="row" style="align-items:flex-start"><span class="rm"><b>${esc(s.n)}</b><small>Contributed ${rpS(s.c)} · ${s.hit!=null?'target '+fMY(addM(NOW,s.hit)):'target not reached'}</small></span><span class="rr"><b>${rpS(s.fv)}</b>${s.cur?'<small>Now editing</small>':`<span style="display:flex;gap:4px;margin-top:4px"><button class="btn sm" data-a="scenLoad" data-id="${s.id}">Load</button><button class="ib" style="width:36px;height:36px" data-a="scenDel" data-id="${s.id}" aria-label="Delete scenario">${ic('trash',16)}</button></span>`}</span></div>`).join('')}</div>`:empty('sliders','No saved scenarios','Save the current simulation to compare it against others.'))};
A.scenLoad=el=>{const s=byId(S.scen,el.dataset.id);S.proj={...s.p};closeSheet();render();toast(`Loaded ${s.n}`,'info')};
A.scenDel=el=>{S.scen=S.scen.filter(s=>s.id!==el.dataset.id);closeSheet();A.scenCmp();render()};

/* assistant */
function ensureChat(){if(!curChat()){const c={id:'c'+uid(),title:'New conversation',at:isoT(NOW),msgs:[]};S.chats.unshift(c);S.chatId=c.id}return curChat()}
function ask(q){q=q.trim();if(!q||ui.typing)return;if(ui.tab!=='assistant'||ui.sub.assistant!=='chat'){closeSheets();ui.pages=[];renderPages();ui.tab='assistant';ui.sub.assistant='chat';setHash()}
 const c=ensureChat();c.msgs.push({r:'u',text:q});if(c.title==='New conversation')c.title=q.length>48?q.slice(0,46)+'…':q;c.at=isoT(NOW);ui.typing=true;render();scrollChat();
 setTimeout(()=>{const a=aiReply(q);c.msgs.push({r:'a',text:a.text,acts:a.acts});ui.typing=false;render();scrollChat()},800+Math.random()*700)}
const scrollChat=()=>requestAnimationFrame(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'}));
A.ask=el=>ask(el.dataset.q);
A.chatNew=()=>{const c=curChat();if(c&&!c.msgs.length){toast('This conversation is already empty','info');return}S.chatId=null;render();toast('New conversation','info')};
A.chatHist=()=>sheet('Conversation history',S.chats.filter(c=>c.msgs.length).length?`<div class="list">${S.chats.filter(c=>c.msgs.length).map(c=>`<div class="row"><button style="flex:1;display:flex;gap:12px;align-items:center;text-align:left;color:inherit;min-width:0" data-a="chatOpen" data-id="${c.id}"><span class="cic" style="--c:var(--brand)">${ic('chat',18)}</span><span class="rm"><b>${esc(c.title)}</b><small>${fDs(P(c.at))} · ${c.msgs.length} messages${c.id===S.chatId?' · current':''}</small></span></button><button class="ib" data-a="chatDel" data-id="${c.id}" aria-label="Delete conversation">${ic('trash',18)}</button></div>`).join('')}</div>`:empty('chat','No conversations yet','Ask a question to start one.'));
A.chatOpen=el=>{S.chatId=el.dataset.id;closeSheet();goTo('assistant','chat');scrollChat()};
A.chatDel=el=>{S.chats=S.chats.filter(c=>c.id!==el.dataset.id);if(S.chatId===el.dataset.id)S.chatId=null;closeSheet();render();A.chatHist()};
A.copyMsg=el=>{const t=curChat()?.msgs[+el.dataset.i]?.text||'';copyText(t.replace(/\*\*/g,''))};
A.copyReview=()=>copyText((S.review?.text||'').replace(/\*\*/g,''));
function copyText(t){try{navigator.clipboard.writeText(t).then(()=>toast('Copied to clipboard'),()=>toast("Couldn't copy here — select the text instead",'err'))}catch(e){toast("Couldn't copy here — select the text instead",'err')}}
A.msgAct=el=>{const a=curChat()?.msgs[+el.dataset.i]?.acts?.[+el.dataset.j];if(!a)return;if(a.afford){S.afford={...S.afford,price:a.afford,name:S.afford.name||'Purchase'};ui.affDone=true}if(a.goal){goTo('wealth','goals');A.goal({dataset:{id:a.goal}});return}const [t,s]=a.go.split('/');goTo(t,s)};
A.genReview=()=>{ui.reviewing=true;render();setTimeout(()=>{ui.reviewing=false;S.review={at:isoT(NOW),text:genReviewText()};render();toast('Financial review ready')},1300)};
A.reviewChat=()=>{const c=ensureChat();c.msgs.push({r:'u',text:'Generate my monthly financial review'},{r:'a',text:S.review.text,acts:[{l:'Open budget',go:'plan/budget'},{l:'Payday planner',go:'plan/payday'}]});if(c.title==='New conversation')c.title='Monthly financial review';goTo('assistant','chat');scrollChat()};

/* notifications */
A.ncat=el=>{ui.ncat=el.dataset.v;renderPages()};
A.nRead=el=>{byId(S.notifs,el.dataset.id).read=true;render();renderPages()};
A.nAll=()=>{S.notifs.forEach(n=>n.read=true);render();renderPages();toast('All notifications marked as read')};
A.nOpen=el=>{const n=byId(S.notifs,el.dataset.id);n.read=true;const g=n.go||{};
 if(g.tx){const x=byId(S.txs,g.tx);goTo('activity','tx');if(x)openTx(x.id);else toast('That transaction no longer exists','info')}
 else if(g.goal){goTo('wealth','goals');A.goal({dataset:{id:g.goal}})}
 else if(g.tab)goTo(g.tab,g.sub);else{render();renderPages()}};
A.nPrefs=()=>{const s=S.set;sheet('Notification preferences',`<div class="list">${Object.entries(NCAT).map(([k,[l,i]])=>`<div class="row"><span class="cic" style="--c:var(--brand)">${ic(i,18)}</span><span class="rm"><b>${l}</b></span>${sw(s.notif[k],'nTog',`data-k="${k}"`)}</div>`).join('')}<div class="row"><span class="cic" style="--c:#56688F">${ic('moon',18)}</span><span class="rm"><b>Quiet hours</b><small>22:00 – 07:00, except payday</small></span>${sw(s.quiet,'quietTog')}</div></div><div class="btns" style="margin-top:14px"><button class="btn" data-a="testNotif">${ic('bell',18)}Test notification</button><button class="btn" data-a="lockPrev">${ic('phone',18)}Lock screen preview</button></div>`)};
A.nTog=el=>{const k=el.dataset.k;S.set.notif[k]=!S.set.notif[k];A.swTog(el);save();renderPages()};
A.quietTog=el=>{S.set.quiet=!S.set.quiet;A.swTog(el);save()};
A.testNotif=()=>{banner(`Safe to spend today: ${rp(Math.max(0,m.leftToday),{show:1})}`,`${m.c.left} days to payday · ${rp(m.remain,{show:1})} left this cycle.`);toast('Test notification sent','info')};
A.lockPrev=()=>{const d=NOW;sheet('Lock screen examples',`<div class="lock"><div class="tm">${fT(d)}</div><div class="dt">${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d.getDay()]}, ${d.getDate()} ${['January','February','March','April','May','June','July','August','September','October','November','December'][d.getMonth()]}</div>
 ${[['Rp30.000 · Bakso Pak Kumis','Cash · Rp36.707 left for today','2h ago'],['YouTube Premium renews Monday','Rp59.000 from ShopeePay on 14 Dec','6h ago'],['Salary received · Rp6.500.000',"Tap to confirm this month's allocation plan",'25 Nov'],['Milestone: Rp10 juta net worth','10% of the way to your first 100 million','28 Aug']].map(([t,b,w])=>`<div class="banner"><span class="logo">${LOGO}</span><div style="flex:1;min-width:0"><div class="bn-h"><span>COMPOUND</span><span>${w}</span></div><b>${t}</b><p>${b}</p></div></div>`).join('')}</div><p class="note">${ic('lock',14)}<span>With privacy mode on, lock-screen amounts are hidden (“Rp•••••”).</span></p>`)};

/* settings sheets */
A.sProfile=()=>{closeSheets();sheet('Edit profile',`${fld('Full name',`<input id="pN" value="${esc(S.user.name)}" maxlength="40" autocomplete="name">`)}${fld('Email',`<input id="pE" type="email" value="${esc(S.user.email)}" autocomplete="email">`)}${fld('City',`<input id="pC" value="${esc(S.user.city)}" maxlength="30">`)}`,{foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="sProfileSave">Save</button>`})};
A.sProfileSave=()=>{const r=topSheet();fClear(r);const n=val(r,'pN').trim(),e=val(r,'pE').trim();let ok=true;if(n.length<2){fErr(r,'pN','Enter your name');ok=false}if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)){fErr(r,'pE','Enter a valid email');ok=false}if(!ok)return;Object.assign(S.user,{name:n,email:e,city:val(r,'pC').trim()});closeSheet();render();toast('Profile updated')};
A.sFin=()=>{const s=S.set;sheet('Financial preferences',`${fld('Default wallet for new transactions',selIn('fpW',S.wallets.filter(w=>!w.arch).map(w=>[w.id,w.n]),s.defW))}${fld('Minimum daily budget',amtIn('fpM',s.minDaily),{hint:'Purchases that push your daily budget below this are flagged'})}${fld('Expected investment return (% p.a.)',`<input id="fpR" inputmode="decimal" value="${s.expReturn}">`,{hint:'Used for opportunity cost and goal estimates'})}`,{foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="sFinSave">Save</button>`})};
A.sFinSave=()=>{const r=topSheet(),rr=parseFloat(val(r,'fpR').replace(',','.'));fClear(r);if(!(rr>=0&&rr<=30)){fErr(r,'fpR','Use a value between 0 and 30');return}Object.assign(S.set,{defW:val(r,'fpW'),minDaily:num(val(r,'fpM')),expReturn:rr});closeSheet();render();toast('Preferences saved')};
A.sIncome=()=>sheet('Income configuration',`${fld('Monthly base salary',amtIn('icS',S.set.salary))}${fld('Maximum monthly income',amtIn('icM',S.set.maxIncome),{hint:'Including bonuses and overtime'})}`,{foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="sIncomeSave">Save</button>`});
A.sIncomeSave=()=>{const r=topSheet(),s=num(val(r,'icS')),mx=num(val(r,'icM'));fClear(r);if(!s){fErr(r,'icS','Enter your salary');return}if(mx<s){fErr(r,'icM','Should be at least your base salary');return}S.set.salary=s;S.set.maxIncome=mx;closeSheet();render();toast('Income updated')};
A.sPayday=()=>sheet('Payday configuration',`${fld('Payday (day of month)',selIn('pdD',Array.from({length:28},(_,k)=>[k+1,String(k+1)]),S.set.payday))}<div class="row" style="border:0"><span class="rm"><b>Weekend paydays move to Friday</b><small>Common for Indonesian payroll</small></span>${sw(S.set.weekendShift,'swTog','id="pdW"')}</div>`,{foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="sPaydaySave">Save</button>`});
A.sPaydaySave=()=>{const r=topSheet();S.set.payday=+val(r,'pdD');S.set.weekendShift=r.querySelector('#pdW').classList.contains('on');closeSheet();render();toast(`Payday set to the ${S.set.payday}th`)};
A.sLang=()=>sheet('Currency & language',`${fld('Currency',selIn('lgC',[['IDR','Indonesian Rupiah (Rp)']],'IDR','disabled'),{hint:'Rp1.234.567 · dot thousands separator'})}${fld('Language',selIn('lgL',[['en','English'],['id','Bahasa Indonesia']],S.set.lang))}`,{foot:`<button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="sLangSave">Save</button>`});
A.sLangSave=()=>{S.set.lang=val(topSheet(),'lgL');closeSheet();render();toast(S.set.lang==='id'?'Saved — Bahasa Indonesia arrives in a later build':'Language saved','info')};
A.sGmail=()=>{if(!S.sync.connected){A.gmailConnect({dataset:{}});return}sheet('Gmail integration',`<section class="card okbox" style="box-shadow:none;display:flex;gap:12px;align-items:center"><span class="cic" style="--c:#D93025">${ic('mail')}</span><span style="flex:1"><b>Connected</b><br><small class="lbl">${esc(S.sync.email)}</small></span></section><div class="kv" style="margin-top:8px"><div><span>Access</span><b>Read-only</b></div><div><span>Senders</span><b>BCA, ShopeePay, Gojek</b></div><div><span>Imported total</span><b>${S.sync.imported}</b></div></div>`,{foot:`<button class="btn danger" data-a="gmailOff">Disconnect</button><button class="btn" data-a="go" data-tab="activity" data-sub="sync">Open sync</button>`})};
A.gmailOff=()=>confirmD('Disconnect Gmail?','Automatic tracking stops. Existing transactions stay.',()=>{S.sync.connected=false;closeSheets();render();renderPages();toast('Gmail disconnected')},{ok:'Disconnect'});
A.sSec=()=>sheet('Privacy & security',`<div class="list"><div class="row"><span class="rm"><b>Face ID unlock</b><small>Required when opening Compound</small></span>${sw(S.set.faceid,'faceTog')}</div><div class="row"><span class="rm"><b>Privacy mode</b><small>Hide amounts on screen and lock screen</small></span>${sw(S.set.privacy,'privacy')}</div></div>${fld('Auto-lock',selIn('slA',[['Immediately','Immediately'],['1 min','After 1 minute'],['5 min','After 5 minutes']],S.set.autolock,'data-c="autolock"'))}<p class="note">${ic('lock',14)}<span>Data in this prototype stays in your browser storage.</span></p>`);
A.faceTog=el=>{S.set.faceid=!S.set.faceid;A.swTog(el);save();renderPages()};
A.sExport=()=>sheet('Export data',`<div style="margin:-12px 0 12px">${seg([['csv','Transactions CSV'],['json','Full JSON']],'csv','expFmt')}</div><textarea id="expT" readonly style="width:100%;height:220px;border-radius:13px;border:1px solid var(--line);background:var(--card);padding:10px;font:12px/1.5 ui-monospace,monospace" aria-label="Export">${esc(exportCSV())}</textarea>`,{foot:`<button class="btn pri" data-a="expCopy">${ic('copy',18)}Copy</button>`});
function exportCSV(){return 'date,time,type,name,category,wallet,to,amount,source,note\n'+[...S.txs].sort((a,b)=>a.t.localeCompare(b.t)).map(x=>[x.t.slice(0,10),x.t.slice(11),x.type,x.name,(CATS[x.cat]||{}).n||'',W(x.w)?.n||'',W(x.to)?.n||'',x.type==='expense'?-x.amt:x.amt,x.src,x.note].map(v=>/[",\n]/.test(String(v))?`"${String(v).replace(/"/g,'""')}"`:v).join(',')).join('\n')}
A.expFmt=el=>{const t=$('#expT');t.value=el.dataset.v==='csv'?exportCSV():JSON.stringify(S,null,1);el.parentElement.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b===el))};
A.expCopy=()=>copyText($('#expT').value);
A.sAbout=()=>sheet('About Compound',`<div style="text-align:center;display:grid;justify-items:center;gap:6px"><span class="logo" style="width:60px;height:60px;border-radius:18px">${LOGO}</span><h2>Compound</h2><p class="sub" style="margin:0">Build wealth, one day at a time.</p></div><div class="kv" style="margin-top:14px"><div><span>Version</span><b>0.9.0 (prototype)</b></div><div><span>Platform</span><b>PWA · iOS-style</b></div><div><span>Data</span><b>Sample data, local only</b></div><div><span>Gmail & AI</span><b>Simulated</b></div></div>`);
A.sReset=()=>confirmD('Reset demo data?','All changes are erased and the original sample data is restored.',()=>{S=seed();S.onboarded=true;ui.pages=[];closeSheets();renderPages();render();toast('Demo data restored')},{ok:'Reset'});
A.signOut=()=>confirmD('Sign out?','You can sign back in any time. Your data stays on this device.',()=>{S.onboarded=false;ui.pages=[];closeSheets();renderPages();save();ui.ob={i:0,d:obDefaults()};obRender()},{ok:'Sign out'});
A.obReplay=()=>{ui.pages=[];renderPages();ui.ob={i:0,d:obDefaults()};obRender()};

/* onboarding actions */
A.obNext=()=>{obGrab();const o=ui.ob,d=o.d,r=$('#onb');fClear(r);let ok=true;
 if(o.i===1){if(!d.salary){fErr(r,'ob_salary','Enter your base salary');ok=false}if(d.maxIncome<d.salary){fErr(r,'ob_maxIncome','Should be at least your base salary');ok=false}}
 if(o.i===2){if(!d.living){fErr(r,'ob_living','Enter a monthly living budget');ok=false}else if(d.trans>d.living){fErr(r,'ob_trans','Transport can’t exceed the living budget');ok=false}}
 if(o.i===4){if(!d.efT){fErr(r,'ob_efT','Set a target');ok=false}if(!d.mainT){fErr(r,'ob_mainT','Set a target');ok=false}}
 if(!ok)return;o.i=Math.min(OBN-1,o.i+1);obRender()};
A.obBack=()=>{obGrab();ui.ob.i=Math.max(0,ui.ob.i-1);obRender()};
A.obSkip=el=>{if(ui.ob.i===6&&el.dataset.off)ui.ob.d.notif=false;ui.ob.i++;obRender()};
A.obGmail=()=>{ui.ob.d.busy=true;obRender();setTimeout(()=>{ui.ob.d.busy=false;ui.ob.d.gmail=true;obRender()},1200)};
A.obNotif=()=>{ui.ob.d.notif=true;ui.ob.i++;obRender();toast('Notifications enabled')};
A.obDemo=()=>{S.onboarded=true;ui.ob=null;obRender();render();toast('Exploring with demo data','info')};
A.obFinish=()=>{const d=ui.ob.d;Object.assign(S.set,{salary:d.salary,maxIncome:d.maxIncome,payday:d.payday});S.budget.monthly=d.living;S.budget.cats.trans=d.trans;
 ['bca','spay','cash','ef'].forEach(k=>{const w=W(k);if(w)w.bal=d[k]});const ge=S.goals.find(g=>g.id==='ef'),gm=S.goals.find(g=>g.id==='g100');if(ge)ge.tgt=d.efT;if(gm)gm.tgt=d.mainT;
 S.sync.connected=!!d.gmail;Object.keys(S.set.notif).forEach(k=>S.set.notif[k]=!!d.notif);S.onboarded=true;ui.ob=null;obRender();ui.tab='home';setHash();render();toast(`Welcome to Compound, ${S.user.name.split(' ')[0]}`)};

/* ================= inputs ================= */
const IN={};
IN.q=el=>{ui.f.q=el.value;const l=$('#txlist');if(l)l.innerHTML=txList()};
IN.aff=()=>{affGrab();if(ui.affDone){const b=$('#affres');if(b)b.innerHTML=affordRes()}save()};
IN.allocAmt=el=>{S.alloc.rows[el.dataset.k]=num(el.value);allocRefresh(el)};
IN.allocPct=el=>{const tot=allocTot();S.alloc.rows[el.dataset.k]=Math.round(tot*el.value/100/1000)*1000;allocRefresh(el)};
IN.allocInc=el=>{if(el.id==='aBase')S.set.salary=num(el.value);else S.alloc.bonus=num(el.value);allocRefresh(el)};
IN.proj=el=>{S.proj[el.dataset.k]=num(el.value);projRefresh()};
IN.projR=el=>{const k=el.dataset.k;S.proj[k]=parseFloat(el.value);const o=$('#pv_'+k);if(o)o.textContent=k==='mo'?rp(S.proj.mo,{show:1}):k==='r'?String(S.proj.r).replace('.',',')+'%':S.proj.yrs+(S.proj.yrs>1?' years':' year');projRefresh()};
IN.projSel=el=>{S.proj.bonusF=+el.value;projRefresh()};
IN.obLive=el=>{const o=$('#obDaily');if(o)o.textContent=rp(num(el.value)/30,{show:1})};
IN.autolock=el=>{S.set.autolock=el.value;save();renderPages()};
IN.billTy=el=>{const b=topSheet()?.querySelector('#bInst');if(b)b.style.display=el.value==='inst'||el.value==='paylater'?'grid':'none'};

/* ================= wiring ================= */
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el||el.disabled)return;const f=A[el.dataset.a];if(!f)return;if(el.tagName==='BUTTON'&&el.closest('form'))e.preventDefault();try{f(el,e)}catch(err){console.error(err);toast('Something went wrong — please try again','err')}});
document.addEventListener('input',e=>{const el=e.target;const k=el.dataset.i;if(!k&&!el.dataset.x)return;
 if(k==='money'){const n=num(el.value);el.value=n?nf.format(n):'';el.closest('.fld')?.classList.remove('bad')}
 if(k&&IN[k])IN[k](el);if(el.dataset.x&&IN[el.dataset.x])IN[el.dataset.x](el)});
document.addEventListener('change',e=>{const el=e.target,k=el.dataset.c;if(k&&IN[k])IN[k](el)});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;if(f.dataset.f==='chat'){const t=f.querySelector('textarea');const v=t.value;t.value='';ask(v)}});
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.shiftKey&&e.target.id==='chatIn'){e.preventDefault();e.target.form.requestSubmit()}
 if(e.key==='Escape'){const d=layer().querySelector('.dlg-wrap');if(d){d.remove();return}if(topSheet()){closeSheet();return}if(ui.pages.length){A.back();return}}});
window.addEventListener('hashchange',()=>{const [t,s]=location.hash.slice(1).split('-');if(V[t]&&(t!==ui.tab||(s&&s!==ui.sub[t]))){ui.tab=t;if(s&&SUBS[t]?.some(x=>x[0]===s))ui.sub[t]=s;render()}});
(function boot(){const [t,s]=location.hash.slice(1).split('-');if(V[t]){ui.tab=t;if(s&&SUBS[t]?.some(x=>x[0]===s))ui.sub[t]=s}
 render();if(!S.onboarded){ui.ob={i:0,d:obDefaults()};obRender()}})();

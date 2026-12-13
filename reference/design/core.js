'use strict';
/* ================= utilities ================= */
const KEY='compound.v1';
const _now=new Date();
const NOW=new Date(2026,11,11,_now.getHours(),_now.getMinutes()); // demo "today" keeps sample data coherent
const pad=n=>String(n).padStart(2,'0');
const isoD=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const isoT=d=>`${isoD(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const P=s=>{const [a,b='00:00']=String(s).split('T');const [y,mo,d]=a.split('-').map(Number);const [h,mi]=b.split(':').map(Number);return new Date(y,(mo||1)-1,d||1,h||0,mi||0)};
const DAY=864e5;
const day0=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());
const dayDiff=(a,b)=>Math.round((day0(a)-day0(b))/DAY);
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const fD=d=>`${WD[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`;
const fDs=d=>`${d.getDate()} ${MON[d.getMonth()]}`;
const fDy=d=>`${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
const fMY=d=>d?`${MON[d.getMonth()]} ${d.getFullYear()}`:'—';
const fT=d=>`${pad(d.getHours())}:${pad(d.getMinutes())}`;
const addM=(d,n)=>new Date(d.getFullYear(),d.getMonth()+n,Math.min(d.getDate(),28));
const nf=new Intl.NumberFormat('id-ID');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=s=>Number(String(s??'').replace(/[^\d]/g,''))||0;
const uid=()=>Math.random().toString(36).slice(2,9);
const $=s=>document.querySelector(s);
const sum=(a,f=x=>x)=>a.reduce((s,x)=>s+f(x),0);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const priv=()=>S&&S.set.privacy;
function rp(n,o={}){if(priv()&&!o.show)return 'Rp•••••';const a=Math.round(Math.abs(n));return (n<0&&a?'−':(o.sign&&n>0?'+':''))+'Rp'+nf.format(a)}
function rpS(n,o={}){if(priv()&&!o.show)return 'Rp•••';const a=Math.abs(n),s=n<0?'−':(o.sign&&n>0?'+':'');const f=(v)=>v.toLocaleString('id-ID',{maximumFractionDigits:1});
 if(a>=1e9)return s+'Rp'+f(a/1e9)+' M';if(a>=1e6)return s+'Rp'+f(a/1e6)+' jt';if(a>=1e3)return s+'Rp'+Math.round(a/1e3)+' rb';return s+'Rp'+Math.round(a)}
const pct=(x,d=0)=>(x*100).toLocaleString('id-ID',{maximumFractionDigits:d})+'%';

/* ================= icons ================= */
const I={
home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
list:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
plan:'<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M8 2.5v3M16 2.5v3M3 10h18M8 14.5h3M8 17.5h6"/>',
wealth:'<path d="M3 20h18"/><path d="m5 15 4.5-4.5 3.5 3.5L20 7"/><path d="M15 7h5v5"/>',
spark:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
bell:'<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8.5 3 8.5H3S6 15 6 8"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
swap:'<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
sync:'<path d="M20.5 9A8.5 8.5 0 0 0 5 7.5L3 10M3.5 15A8.5 8.5 0 0 0 19 16.5l2-2.5"/><path d="M3 4v6h6M21 20v-6h-6"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
filter:'<path d="M4 5h16l-6 7.5V19l-4 2v-8.5z"/>',
sort:'<path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5"/>',
chev:'<path d="m9 6 6 6-6 6"/>',
back:'<path d="m15 5-7 7 7 7"/>',
x:'<path d="M6 6l12 12M18 6 6 18"/>',
check:'<path d="m5 12.5 4.5 4.5L19 7"/>',
wallet:'<path d="M16 7V4.5a1 1 0 0 0-1.3-1L4 7"/><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M16 13.5h2"/>',
bank:'<path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18"/>',
ewallet:'<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10 18.5h4M9 7h6v5H9z"/>',
cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
shield:'<path d="M12 3 4.5 6v6c0 4.8 3.3 7.9 7.5 9 4.2-1.1 7.5-4.2 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>',
trend:'<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
note:'<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
send:'<path d="M5 12h13M12 5l7 7-7 7"/>',
eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
eyeoff:'<path d="M3 3l18 18M10.6 5.1Q11.3 5 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
archive:'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>',
alert:'<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.5h.01"/>',
info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>',
bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8S10.5 3.5 8 4.5 9 8 12 8zM12 8s1.5-4.5 4-3.5S15 8 12 8z"/>',
coffee:'<path d="M4 9h13v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z"/><path d="M17 10.5h1.5a2.5 2.5 0 0 1 0 5H17M8 2.5v3M12 2.5v3"/>',
basket:'<path d="M3 9.5h18l-2 10.5H5z"/><path d="m8 9.5 4-6 4 6M9.5 13.5v3M14.5 13.5v3"/>',
bus:'<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M8 21v-3M16 21v-3M8 14.5h.01M16 14.5h.01"/>',
bag:'<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
film:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7.5 4v16M16.5 4v16M3 9h4.5M3 15h4.5M16.5 9H21M16.5 15H21"/>',
heart:'<path d="M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20z"/>',
dots:'<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
house:'<path d="M4 10 12 4l8 6v10H4z"/><path d="M10 20v-5h4v5"/>',
repeat:'<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
card:'<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20M6 15h4"/>',
briefcase:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4.5h6V7M3 13h18"/>',
plusc:'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
sliders:'<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
flag:'<path d="M5 21V4M5 4h12l-2.5 4.5L17 13H5"/>',
map:'<path d="m3 6.5 6-3 6 3 6-3v14l-6 3-6-3-6 3z"/><path d="M9 3.5v14M15 6.5v14"/>',
lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
download:'<path d="M12 3v12M7 10l5 5 5-5M4 20.5h16"/>',
logout:'<path d="M15 4h4v16h-4M10 17l-5-5 5-5M5 12h11"/>',
moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.8 3.7 5.8 3.7 9s-1.2 6.2-3.7 9c-2.5-2.8-3.7-5.8-3.7-9S9.5 5.8 12 3z"/>',
pie:'<path d="M12 3v9h9a9 9 0 1 1-9-9z"/><path d="M15 3.4A9 9 0 0 1 20.6 9H15z"/>',
target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
history:'<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5M12 7.5V12l3 2"/>',
chat:'<path d="M4 5h16v11H9.5L5 20v-4H4z"/>',
receipt:'<path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21z"/><path d="M9 8h6M9 12h6"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
arrowUp:'<path d="M12 19V5M6 11l6-6 6 6"/>',
arrowDown:'<path d="M12 5v14M6 13l6 6 6-6"/>',
bookmark:'<path d="M6 3h12v18l-6-4-6 4z"/>',
calc:'<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8.5 6.5h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5"/>',
coins:'<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7M3 11v4c0 1.7 2.7 3 6 3 1 0 2-.1 2.8-.4"/><circle cx="17" cy="16" r="4.5"/>',
gold:'<path d="M3 19h18l-3-6H6zM7 13l2.5-5h5L17 13"/>',
bond:'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9.5 12h6M9.5 16h6"/>',
index:'<path d="M4 20V10M9.5 20V4M15 20v-8M20.5 20V7"/>',
mm:'<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.4-1-1.4-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.9 2.5 2-1.1 2-2.5 2c-1.1 0-2.1-.5-2.5-1.5M12 6.5V8M12 16v1.5"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
phone:'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>',
};
const ic=(n,s=20)=>`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]||I.dots}</svg>`;
const LOGO=`<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18 9 12l3.5 3L20 6" fill="none" stroke="#C8F26A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="20" cy="6" r="2.2" fill="#C8F26A"/></svg>`;

/* ================= reference data ================= */
const CATS={
 food:{n:'Food & drink',i:'coffee',c:'#E07A3F',g:'living'},
 groc:{n:'Groceries',i:'basket',c:'#2F9E5B',g:'living'},
 trans:{n:'Transport',i:'bus',c:'#2F7FD1',g:'living'},
 shop:{n:'Shopping',i:'bag',c:'#C2508A',g:'living'},
 ent:{n:'Entertainment',i:'film',c:'#8B5CF6',g:'living'},
 health:{n:'Health & care',i:'heart',c:'#D94B4B',g:'living'},
 other:{n:'Other',i:'dots',c:'#7A8580',g:'living'},
 rent:{n:'Rent',i:'house',c:'#56688F',g:'mandatory'},
 bills:{n:'Bills & utilities',i:'bolt',c:'#C9952B',g:'mandatory'},
 subs:{n:'Subscriptions',i:'repeat',c:'#6D6AE8',g:'mandatory'},
 debt:{n:'Installments',i:'card',c:'#A1584A',g:'mandatory'},
 salary:{n:'Salary',i:'briefcase',c:'#0B8457',g:'income'},
 bonus:{n:'Bonus',i:'gift',c:'#0B8457',g:'income'},
 inc:{n:'Other income',i:'plusc',c:'#0B8457',g:'income'},
 transfer:{n:'Internal transfer',i:'swap',c:'#6B7A72',g:'transfer'},
 adjust:{n:'Balance adjustment',i:'sliders',c:'#6B7A72',g:'transfer'}
};
const catsFor=t=>Object.keys(CATS).filter(k=>t==='income'?CATS[k].g==='income':(CATS[k].g==='living'||CATS[k].g==='mandatory'));
const ASSET={mm:{n:'Money market',c:'#2F9E77',i:'mm'},bond:{n:'Government bonds',c:'#2F7FD1',i:'bond'},index:{n:'Index funds',c:'#8B5CF6',i:'index'},gold:{n:'Gold',c:'#C9952B',i:'gold'}};
const NCAT={tx:['Transactions','receipt'],budget:['Budget alerts','alert'],salary:['Salary & bonus','briefcase'],milestone:['Milestones','flag'],pay:['Payment reminders','clock'],sync:['Sync alerts','sync'],insight:['Insights','spark']};
const BILLTY={sub:'Subscription',bill:'Recurring bill',inst:'Installment',paylater:'Paylater'};
const ALLOC=[['mand','Mandatory expenses','house','#56688F'],['living','Living expenses','coffee','#E07A3F'],['ef','Emergency fund','shield','#0B8457'],['save','Savings','bookmark','#2F7FD1'],['inv','Investment','trend','#8B5CF6']];
const TEMPLATES=[{id:'bal',n:'Balanced (default)',p:{mand:37.2,living:35.4,ef:10.8,save:1.2,inv:15.4}},{id:'agg',n:'Aggressive saver',p:{mand:37.2,living:27.8,ef:10,save:5,inv:20}},{id:'emf',n:'Emergency first',p:{mand:37.2,living:33.8,ef:20,save:1,inv:8}}];
// cash-flow history (previous cycles), net worth history Jan–Nov 2026 (in Rp)
const CASHH=[['Jul',6500000,4950000],['Aug',8700000,5420000],['Sep',6500000,4710000],['Oct',6500000,5060000],['Nov',6500000,4880000]];
const NWH=[4100000,4900000,5600000,6200000,6900000,7800000,8400000,9900000,10600000,11500000,12400000];
const BUDH=[['Jul',2190000],['Aug',2460000],['Sep',2410000],['Oct',2180000],['Nov',2260000]];

const T=[
['11-12','12:30','Warteg Bahari','food','cash','e',24000,'m'],
['11-14','19:05','GoFood – Ayam Geprek','food','spay','e',46000,'a'],
['11-16','10:12','Superindo','groc','bca','e',156800,'a'],
['11-18','08:01','Gojek GoRide','trans','spay','e',19000,'a'],
['11-20','20:40','Shopee – sandal','shop','spay','e',89000,'a'],
['11-22','13:15','Kopi Kenangan','food','spay','e',24000,'a'],
['11-23','16:30','Kimia Farma','health','cash','e',27500,'m'],
['11-24','19:45','Mie Gacoan','food','spay','e',39000,'a'],
['11-25','08:15','Gaji PT Nusantara Digital','salary','bca','i',6500000,'a'],
['11-25','09:30','To Emergency fund','transfer','bca','t',700000,'m','ef'],
['11-25','09:32','Top-up Bibit','transfer','bca','t',1000000,'a','inv'],
['11-25','12:10','Top-up ShopeePay','transfer','bca','t',300000,'a','spay'],
['11-25','12:40','Mie Gacoan','food','spay','e',38000,'a'],
['11-25','17:20','KRL – top-up KMT','trans','bca','e',50000,'a'],
['11-26','07:40','Kos Bu Ratna – December','rent','bca','e',1500000,'m'],
['11-26','08:10','Kopi Kenangan','food','spay','e',24000,'a'],
['11-27','12:15','Warteg Bahari','food','cash','e',22000,'m'],
['11-27','19:30','Indomaret','groc','spay','e',67500,'a'],
['11-28','10:05','BPJS Kesehatan','bills','bca','e',150000,'a'],
['11-28','10:06','SPayLater installment 3/6','debt','spay','e',150000,'a'],
['11-28','19:50','GrabFood – Sate Khas Senayan','food','spay','e',86000,'a'],
['11-29','11:00','Superindo','groc','bca','e',142300,'a'],
['11-29','19:00','XXI Grand Indonesia','ent','spay','e',50000,'a'],
['11-30','15:20','Janji Jiwa','food','spay','e',28000,'a'],
['12-01','07:00','Netflix','subs','bca','e',54000,'a'],
['12-01','12:20','Warteg Bahari','food','cash','e',25000,'m'],
['12-01','17:45','Guardian','health','bca','e',47500,'a'],
['12-01','18:20','ATM BCA withdrawal','transfer','bca','t',200000,'a','cash'],
['12-02','08:30','Gojek GoRide','trans','spay','e',18000,'a'],
['12-02','19:10','GoFood – Bakmi GM','food','spay','e',68000,'a'],
['12-03','08:05','Kopi Kenangan','food','spay','e',24000,'a'],
['12-03','09:00','Telkomsel Halo','bills','bca','e',85000,'a'],
['12-04','12:30','Nasi Padang Sederhana','food','cash','e',32000,'m'],
['12-04','21:15','Tokopedia – kemeja','shop','bca','e',189000,'a'],
['12-05','07:00','iCloud+ 50 GB','subs','bca','e',15000,'a'],
['12-05','07:01','BCA laptop installment 4/12','debt','bca','e',250000,'a'],
['12-06','10:20','PLN token listrik','bills','spay','e',100000,'a'],
['12-06','16:40','Alfamart','groc','spay','e',42800,'a'],
['12-06','19:30','CGV Pacific Place','ent','bca','e',55000,'a'],
['12-07','10:00','Top-up ShopeePay','transfer','bca','t',200000,'a','spay'],
['12-07','12:50','Mie Gacoan','food','spay','e',41000,'a'],
['12-08','12:10','Warteg Bahari','food','cash','e',23000,'m'],
['12-08','20:05','Shopee – phone case','shop','spay','e',79000,'a'],
['12-09','08:15','Gojek GoRide','trans','spay','e',21000,'a'],
['12-09','17:30','Kimia Farma','health','cash','e',38000,'m'],
['12-09','20:10',"GrabFood – McDonald's",'food','spay','e',72000,'a',null,1],
['12-10','08:05','Kopi Kenangan','food','spay','e',24000,'a'],
['12-10','21:30','Shopee – USB-C cable','shop','spay','e',59000,'a',null,1],
['12-11','12:20','Bakso Pak Kumis','food','cash','e',30000,'m'],
];
const SYNCPOOL=[{name:'Kopi Kenangan',cat:'food',w:'spay',amt:24000,src:'ShopeePay'},{name:'Gojek GoRide',cat:'trans',w:'spay',amt:17000,src:'ShopeePay'},{name:'Indomaret',cat:'groc',w:'bca',amt:38900,src:'BCA'}];

function seed(){
 const txs=T.map((r,i)=>({id:'t'+i,t:`2026-${r[0]}T${r[1]}`,name:r[2],cat:r[3],w:r[4],type:{e:'expense',i:'income',t:'transfer'}[r[5]],amt:r[6],src:r[7]==='a'?'auto':'manual',to:r[8]||null,review:!!r[9],note:''}));
 return {v:1,onboarded:false,
 user:{name:'Raka Pratama',email:'raka.pratama@gmail.com',city:'Jakarta',since:'2025-03-02'},
 set:{theme:'system',privacy:false,lang:'en',payday:25,weekendShift:true,cycle:'payday',salary:6500000,maxIncome:8700000,defW:'bca',minDaily:35000,expReturn:6,
  notif:{tx:true,budget:true,salary:true,milestone:true,pay:true,sync:true,insight:true},quiet:true,faceid:true,autolock:'1 min'},
 wallets:[
  {id:'bca',n:'BCA Tahapan',k:'spend',ty:'bank',bal:1450000,c:'#1F5FAF',no:'•••• 4821'},
  {id:'spay',n:'ShopeePay',k:'spend',ty:'ewallet',bal:380000,c:'#EE4D2D',no:'0812 •••• 7730'},
  {id:'cash',n:'Cash',k:'spend',ty:'cash',bal:170000,c:'#4F8A5B',no:'In wallet'},
  {id:'ef',n:'Emergency fund',k:'protect',ty:'savings',bal:4000000,c:'#0B5D45',no:'BCA Tahapan Xpresi'},
  {id:'inv',n:'Investment',k:'invest',ty:'invest',bal:0,c:'#7A5AF8',no:'Bibit · linked to portfolio'}],
 txs,
 budget:{monthly:2300000,cats:{food:1100000,groc:450000,trans:100000,shop:300000,ent:200000,health:150000}},
 bills:[
  {id:'b1',n:'Kos Bu Ratna',amt:1500000,ty:'bill',cat:'rent',w:'bca',next:'2026-12-26',rem:true},
  {id:'b2',n:'BPJS Kesehatan',amt:150000,ty:'bill',cat:'bills',w:'bca',next:'2026-12-28',rem:true},
  {id:'b3',n:'SPayLater',amt:150000,ty:'paylater',cat:'debt',w:'spay',next:'2026-12-28',rem:true,left:3,total:6},
  {id:'b4',n:'Netflix',amt:54000,ty:'sub',cat:'subs',w:'bca',next:'2027-01-01',rem:false},
  {id:'b5',n:'Telkomsel Halo',amt:85000,ty:'bill',cat:'bills',w:'bca',next:'2027-01-03',rem:true},
  {id:'b6',n:'iCloud+ 50 GB',amt:15000,ty:'sub',cat:'subs',w:'bca',next:'2027-01-05',rem:false},
  {id:'b7',n:'BCA laptop installment',amt:250000,ty:'inst',cat:'debt',w:'bca',next:'2027-01-05',rem:true,left:8,total:12},
  {id:'b8',n:'PLN token listrik',amt:100000,ty:'bill',cat:'bills',w:'spay',next:'2027-01-06',rem:true},
  {id:'b9',n:'Spotify Premium',amt:54990,ty:'sub',cat:'subs',w:'bca',next:'2026-12-22',rem:true},
  {id:'b10',n:'YouTube Premium',amt:59000,ty:'sub',cat:'subs',w:'spay',next:'2026-12-14',rem:true}],
 holdings:[
  {id:'h1',n:'Sucorinvest Money Market Fund',ty:'mm',inv:3200000,val:3318400,note:'Yield ≈ 4,6% p.a.'},
  {id:'h2',n:'ORI025T3 Government Bond',ty:'bond',inv:3000000,val:3000000,note:'Coupon 6,25% p.a., monthly'},
  {id:'h3',n:'BNP Paribas IDX Growth30',ty:'index',inv:2000000,val:1946000,note:'Index fund · IDX30'},
  {id:'h4',n:'Emas Antam · 1,2 g',ty:'gold',inv:1500000,val:1585000,note:'Pegadaian Digital'}],
 realized:118700,
 invLog:[
  {id:'l1',d:'2026-11-25',h:'h1',k:'buy',amt:1000000},{id:'l2',d:'2026-11-15',h:'h2',k:'div',amt:15625},
  {id:'l3',d:'2026-10-25',h:'h3',k:'buy',amt:1000000},{id:'l4',d:'2026-10-15',h:'h2',k:'div',amt:15625},
  {id:'l5',d:'2026-09-25',h:'h4',k:'buy',amt:750000},{id:'l6',d:'2026-08-30',h:'h1',k:'sell',amt:541200},
  {id:'l7',d:'2026-08-25',h:'h2',k:'buy',amt:3000000},{id:'l8',d:'2026-07-25',h:'h3',k:'buy',amt:1000000}],
 goals:[
  {id:'ef',n:'Emergency fund',ic:'shield',tgt:15000000,link:'ef',mo:700000,r:3,c:'#0B8457',hist:[['2025-09',3750000],['2026-06',7500000]]},
  {id:'g100',n:'First 100 million',ic:'flag',tgt:100000000,link:'nw',mo:1780000,r:6,c:'#C8F26A',main:true,hist:[['2025-03',1e6],['2026-02',5e6],['2026-08',1e7]]},
  {id:'trip',n:'Labuan Bajo trip',ic:'map',tgt:6000000,cur:1800000,mo:400000,r:0,c:'#2F7FD1',hist:[['2026-11',1500000]]}],
 notifs:[
  {id:'n1',cat:'tx',title:'Rp30.000 · Bakso Pak Kumis',body:'Recorded from Cash. Rp36.707 left for today.',t:'2026-12-11T12:21',read:false,go:{tx:'t48'}},
  {id:'n8',cat:'salary',title:'Payday in 14 days',body:'Review your allocation for 25 Dec. A year-end bonus is expected.',t:'2026-12-11T08:00',read:false,go:{tab:'plan',sub:'payday'}},
  {id:'n4',cat:'pay',title:'YouTube Premium renews Mon',body:'Rp59.000 from ShopeePay on 14 Dec.',t:'2026-12-11T09:00',read:false,go:{tab:'plan',sub:'bills'}},
  {id:'n2',cat:'budget',title:'Shopping is over budget',body:'Rp327.000 of Rp300.000 spent this cycle — 9% over.',t:'2026-12-10T21:31',read:false,go:{tab:'plan',sub:'budget'}},
  {id:'n3',cat:'sync',title:"1 email couldn't be read",body:'A BCA QRIS notification needs your review.',t:'2026-12-10T21:00',read:true,go:{tab:'activity',sub:'sync'}},
  {id:'n5',cat:'insight',title:'Food delivery is up 18%',body:'Rp226.000 on GrabFood and GoFood this cycle.',t:'2026-12-09T20:30',read:true,go:{tab:'assistant',sub:'insights'}},
  {id:'n7',cat:'salary',title:'Salary received · Rp6.500.000',body:'Your plan moved Rp1.700.000 to protected savings and investments.',t:'2026-11-25T08:16',read:true,go:{tab:'plan',sub:'payday'}},
  {id:'n6',cat:'milestone',title:'Net worth passed Rp10 juta',body:'Next milestone on the way to 100 million: Rp25 juta.',t:'2026-08-28T10:00',read:true,go:{goal:'g100'}}],
 sync:{connected:true,email:'raka.pratama@gmail.com',last:'2026-12-11T15:00',imported:46,pool:0,
  failed:[{id:'f1',from:'BCA <bca@bca.co.id>',subj:'Internet Transaction Journal',snip:'Pembayaran QRIS · TOKO SUMBER REJ… · Rp 27.500,00 · 10/12/2026 18:42 WIB',amt:27500,guess:'groc',name:'Toko Sumber Rejeki',at:'2026-12-10T18:42',w:'bca'}],
  hist:[{at:'2026-12-11T15:00',n:0,f:0,st:'ok',ms:1400},{at:'2026-12-11T14:00',n:1,f:0,st:'ok',ms:1900},{at:'2026-12-11T13:00',n:1,f:0,st:'ok',ms:1600},{at:'2026-12-10T21:00',n:2,f:1,st:'partial',ms:2600},{at:'2026-12-10T20:00',n:0,f:0,st:'error',ms:30000,err:'Gmail API timeout (simulated)'},{at:'2026-12-10T19:00',n:1,f:0,st:'ok',ms:1700}]},
 alloc:{bonus:0,rows:{mand:2420000,living:2300000,ef:700000,save:80000,inv:1000000},confirmed:null,templates:[]},
 wish:[{id:'w1',name:'Sony WH-1000XM5',price:4299000,cat:'shop',date:'2027-01-10',st:'Not recommended'}],
 afford:{name:'Running shoes',price:850000,cat:'shop',date:'2026-12-13'},
 proj:{init:13400000,mo:1780000,inc:6500000,exp:4720000,bonusF:1,addInc:0,r:6,yrs:10,tgt:100000000},
 scen:[],chats:[],chatId:null};
}

/* ================= state ================= */
let S=null;
try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){S=null}
if(!S||S.v!==1)S=seed();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const ui={tab:'home',sub:{activity:'tx',plan:'budget',wealth:'overview',assistant:'chat'},f:{q:'',date:'all',wallet:'all',cat:'all',type:'all',sort:'new'},pages:[],syncing:false,nwRange:'1y',typing:false,reviewing:false,review:null,affDone:true,donut:-1,billF:'all',calSel:null,ncat:'all',showArch:false,projCmp:false};
let m={};

const W=id=>S.wallets.find(w=>w.id===id);
const hv=()=>sum(S.holdings,h=>h.val);
const hinv=()=>sum(S.holdings,h=>h.inv);
const wbal=w=>w.id==='inv'?w.bal+hv():w.bal;
function cycle(){const pd=S.set.payday;let s,e;
 if(S.set.cycle==='calendar'){s=new Date(NOW.getFullYear(),NOW.getMonth(),1);e=new Date(NOW.getFullYear(),NOW.getMonth()+1,1)}
 else{s=NOW.getDate()>=pd?new Date(NOW.getFullYear(),NOW.getMonth(),pd):new Date(NOW.getFullYear(),NOW.getMonth()-1,pd);e=new Date(s.getFullYear(),s.getMonth()+1,pd)}
 const days=dayDiff(e,s),left=Math.max(1,dayDiff(e,NOW));return {s,e,days,left,elapsed:days-left}}
function M(){const c=cycle();const inC=x=>{const d=P(x.t);return d>=c.s&&d<c.e};
 let inc=0,exp=0,living=0,mand=0,today=0;const byCat={};
 for(const x of S.txs){if(!inC(x))continue;
  if(x.type==='income')inc+=x.amt;
  else if(x.type==='expense'){exp+=x.amt;const g=(CATS[x.cat]||CATS.other).g;
   if(g==='living'){living+=x.amt;byCat[x.cat]=(byCat[x.cat]||0)+x.amt;if(dayDiff(P(x.t),NOW)===0)today+=x.amt}else mand+=x.amt}}
 const ws=S.wallets.filter(w=>!w.arch);
 const spend=sum(ws.filter(w=>w.k==='spend'),wbal),prot=sum(ws.filter(w=>w.k==='protect'),wbal),invest=sum(ws.filter(w=>w.k==='invest'),wbal);
 const liab=sum(S.bills.filter(b=>b.left>0&&(b.ty==='inst'||b.ty==='paylater')),b=>b.amt*b.left);
 const assets=spend+prot+invest,nw=assets-liab;
 const budget=S.budget.monthly,remain=budget-living;
 const allowance=Math.max(0,budget-(living-today))/c.left,leftToday=allowance-today;
 const savings=inc-exp,rate=inc?savings/inc:0;
 return {c,inc,exp,living,mand,today,byCat,spend,prot,invest,liab,assets,nw,budget,remain,allowance,leftToday,savings,rate}}

const gcur=g=>g.link==='ef'?(W('ef')?.bal||0):g.link==='nw'?Math.max(0,m.nw):g.cur;
function monthsTo(cur,tgt,mo,r){let v=cur,n=0;const mr=(r||0)/1200;while(v<tgt&&n<720){v=v*(1+mr)+mo;n++}return n<720?n:null}
function goalEta(g){const n=monthsTo(gcur(g),g.tgt,g.mo,g.r);return n==null?null:addM(NOW,n)}
const MS100=[1e6,5e6,1e7,25e6,5e7,75e6,1e8];
const milestones=g=>g.id==='g100'?MS100:[.25,.5,.75,1].map(p=>Math.round(g.tgt*p));
const nextMs=g=>milestones(g).find(v=>v>gcur(g))||g.tgt;

function applyTx(x,s=1){const a=x.amt*s;const w=W(x.w);if(!w)return;
 if(x.type==='expense')w.bal-=a;else if(x.type==='income'||x.type==='adjust')w.bal+=a;
 else if(x.type==='transfer'){w.bal-=a;const t=W(x.to);if(t)t.bal+=a}}
function addTx(o){const x={id:'t'+uid(),t:isoT(NOW),src:'manual',note:'',review:false,to:null,...o};S.txs.push(x);applyTx(x);return x}

/* ================= overlays ================= */
const layer=()=>$('#layer');
function sheet(title,body,o={}){const w=document.createElement('div');w.className='sh-wrap';
 w.innerHTML=`<div class="scrim" data-a="closeSheet"></div><div class="sheet ${o.cls||''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="grab"></div><div class="sh-h"><h2>${esc(title)}</h2><button class="ib" data-a="closeSheet" aria-label="Close">${ic('x')}</button></div><div class="sh-b">${body}</div>${o.foot?`<div class="sh-f">${o.foot}</div>`:''}</div>`;
 layer().appendChild(w);requestAnimationFrame(()=>requestAnimationFrame(()=>w.classList.add('in')));
 mountCharts(w);if(o.mount)o.mount(w);
 const f=w.querySelector('input:not([type=hidden]),textarea');if(f&&o.focus)setTimeout(()=>f.focus(),320);return w}
function topSheet(){const a=layer().querySelectorAll('.sh-wrap');return a[a.length-1]}
function closeSheet(){const w=topSheet();if(!w)return;w.classList.remove('in');w.querySelectorAll('[data-chart]').forEach(el=>RO.unobserve(el));setTimeout(()=>w.remove(),280)}
function closeSheets(){layer().querySelectorAll('.sh-wrap,.dlg-wrap').forEach(w=>w.remove())}
function confirmD(t,msg,ok,o={}){const w=document.createElement('div');w.className='dlg-wrap';
 w.innerHTML=`<div class="scrim"></div><div class="dlg" role="alertdialog" aria-modal="true" aria-label="${esc(t)}"><h3>${esc(t)}</h3><p>${msg}</p><div class="dlg-b"><button class="btn ghost" data-x="0">Cancel</button><button class="btn ${o.danger===false?'pri':'danger'}" data-x="1">${esc(o.ok||'Delete')}</button></div></div>`;
 w.addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(!b&&!e.target.classList.contains('scrim'))return;e.stopPropagation();w.remove();if(b&&b.dataset.x==='1')ok()});
 layer().appendChild(w);requestAnimationFrame(()=>requestAnimationFrame(()=>w.classList.add('in')));setTimeout(()=>w.querySelector('[data-x="1"]').focus(),60)}
function toast(msg,kind='ok',act){const t=document.createElement('div');t.className='toast '+kind;t.setAttribute('role','status');
 t.innerHTML=`${ic(kind==='err'?'alert':kind==='info'?'info':'check',18)}<span>${esc(msg)}</span>${act?`<button>${esc(act.l)}</button>`:''}`;
 if(act)t.querySelector('button').onclick=()=>{act.fn();t.remove()};
 $('#toasts').appendChild(t);setTimeout(()=>t.classList.add('out'),act?4200:2600);setTimeout(()=>t.remove(),act?4600:3000)}
function banner(title,body){const b=document.createElement('div');b.className='banner';b.setAttribute('role','status');
 b.innerHTML=`<span class="logo">${LOGO}</span><div style="flex:1"><div class="bn-h"><span>COMPOUND</span><span>now</span></div><b>${esc(title)}</b><p>${esc(body)}</p></div>`;
 $('#banners').appendChild(b);requestAnimationFrame(()=>requestAnimationFrame(()=>b.classList.add('in')));
 setTimeout(()=>{b.classList.remove('in');setTimeout(()=>b.remove(),450)},4200)}
function notify(cat,title,body,go,push=true){S.notifs.unshift({id:'n'+uid(),cat,title,body,t:isoT(NOW),read:false,go});if(push&&S.set.notif[cat])banner(title,body)}

/* ================= form helpers ================= */
const fld=(label,inner,o={})=>`<label class="fld ${o.cls||''}"><span>${label}</span>${inner}${o.hint?`<small class="hint">${o.hint}</small>`:''}<small class="err"></small></label>`;
const amtIn=(id,v,o='')=>`<div class="amtin"><i>Rp</i><input id="${id}" inputmode="numeric" autocomplete="off" data-i="money" value="${v?nf.format(v):''}" placeholder="0" ${o}></div>`;
const selIn=(id,opts,v,o='')=>`<select id="${id}" ${o}>${opts.map(([k,l])=>`<option value="${esc(k)}" ${String(k)===String(v)?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
const sw=(on,a,attrs='')=>`<button type="button" class="sw ${on?'on':''}" role="switch" aria-checked="${!!on}" data-a="${a}" ${attrs}><i></i></button>`;
const val=(r,id)=>{const e=r.querySelector('#'+id);return e?e.value:''};
function fErr(r,id,msg){const e=r.querySelector('#'+id);if(!e)return;const f=e.closest('.fld');if(!f)return;f.classList.add('bad');f.querySelector('.err').textContent=msg}
function fClear(r){r.querySelectorAll('.fld.bad').forEach(f=>f.classList.remove('bad'))}

/* ================= charts ================= */
const CH={};
const RO=new ResizeObserver(es=>{for(const e of es){const el=e.target;const f=CH[el.dataset.chart];if(f&&el.isConnected){try{f(el)}catch(err){console.error(err)}}}});
function mountCharts(root){root.querySelectorAll('[data-chart]').forEach(el=>{RO.observe(el);
 if(!el._ev){el._ev=1;el.tabIndex=0;
  const h=e=>{const r=el.getBoundingClientRect();if(!el._n)return;const px=e.clientX-r.left;el._sel=el._pick?el._pick(px):clamp(Math.round((px-el._pl)/(r.width-el._pl-el._pr)*(el._n-1)),0,el._n-1);CH[el.dataset.chart](el)};
  el.addEventListener('pointermove',h);el.addEventListener('pointerdown',h);
  el.addEventListener('keydown',e=>{if(!el._n)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){el._sel=clamp((el._sel??el._n-1)+(e.key==='ArrowLeft'?-1:1),0,el._n-1);CH[el.dataset.chart](el);e.preventDefault()}})}})}
function lineChart(el,o){const Wd=el.clientWidth,H=el.clientHeight;if(Wd<80||!H)return;
 const pl=8,pr=8,pt=16,pb=24,n=o.labels.length;
 const vals=o.series.flatMap(s=>s.v.filter(v=>v!=null));if(o.target)vals.push(o.target*(o.tgtIn?1:0));
 let mx=Math.max(...vals,1)*1.08,mn=o.min??0;if(mx<=mn)mx=mn+1;
 const x=i=>pl+(Wd-pl-pr)*(n<2?.5:i/(n-1)),y=v=>pt+(H-pt-pb)*(1-(v-mn)/(mx-mn));
 const sel=clamp(el._sel??o.def??n-1,0,n-1);let g='';
 for(let k=0;k<=3;k++){const v=mn+(mx-mn)*k/3,yy=y(v);g+=`<line x1="${pl}" x2="${Wd-pr}" y1="${yy}" y2="${yy}" style="stroke:var(--line)"/>`;if(k&&!priv()&&o.fy)g+=`<text x="${pl}" y="${yy-5}" class="ax">${o.fy(v)}</text>`}
 if(o.target&&o.target<mx){const yy=y(o.target);g+=`<line x1="${pl}" x2="${Wd-pr}" y1="${yy}" y2="${yy}" stroke-dasharray="6 5" style="stroke:var(--warn);stroke-width:1.5"/><text x="${Wd-pr}" y="${yy-6}" text-anchor="end" class="ax" style="fill:var(--warn)">${esc(o.tlabel||'Target')}</text>`}
 for(const s of o.series){const pts=s.v.map((v,i)=>v==null?null:[x(i),y(v)]).filter(Boolean);if(!pts.length)continue;
  const d=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join('');
  if(s.fill)g+=`<path d="${d}L${pts[pts.length-1][0]} ${y(mn)}L${pts[0][0]} ${y(mn)}Z" style="fill:${s.c};opacity:.13"/>`;
  g+=`<path d="${d}" fill="none" style="stroke:${s.c};stroke-width:${s.w||2.4}" ${s.dash?'stroke-dasharray="5 5"':''} stroke-linejoin="round" stroke-linecap="round"/>`}
 const step=Math.max(1,Math.ceil(n/(Wd<440?4:7)));
 o.labels.forEach((l,i)=>{const last=i===n-1;if((i%step===0&&(n-1-i>=step*.6||last))||last){const anc=i===0?'start':last?'end':'middle';g+=`<text x="${x(i)}" y="${H-6}" text-anchor="${anc}" class="ax">${esc(l)}</text>`}});
 const sx=x(sel);g+=`<line x1="${sx}" x2="${sx}" y1="${pt-4}" y2="${H-pb}" style="stroke:var(--mute);opacity:.6" stroke-dasharray="2 3"/>`;
 for(const s of o.series){const v=s.v[sel];if(v==null||s.nodot)continue;g+=`<circle cx="${sx}" cy="${y(v)}" r="4.5" style="fill:var(--card);stroke:${s.c};stroke-width:2.5"/>`}
 el.innerHTML=`<svg width="${Wd}" height="${H}" role="img" aria-label="${esc(o.aria||'Chart')}">${g}</svg>`;
 const ro=el.parentElement.querySelector('.readout');if(ro&&o.read)ro.innerHTML=o.read(sel);
 el._n=n;el._pl=pl;el._pr=pr;el._pick=null}
function donutSVG(parts,sel,center){const tot=sum(parts,p=>p.v)||1;let a=-Math.PI/2;const R=88,r=62,cx=100,cy=100;let g='';
 parts.forEach((p,i)=>{const da=p.v/tot*Math.PI*2;if(da<=0)return;const a2=a+da-(parts.length>1?.025:0);const RR=i===sel?R+6:R;
  const pt=(rad,an)=>[cx+rad*Math.cos(an),cy+rad*Math.sin(an)];const large=da>Math.PI?1:0;
  const [x1,y1]=pt(RR,a),[x2,y2]=pt(RR,Math.max(a,a2)),[x3,y3]=pt(r,Math.max(a,a2)),[x4,y4]=pt(r,a);
  g+=`<path d="M${x1} ${y1}A${RR} ${RR} 0 ${large} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${large} 0 ${x4} ${y4}Z" style="fill:${p.c};opacity:${sel<0||sel===i?1:.35};cursor:pointer" data-a="donut" data-i="${i}"/>`;a+=da});
 return `<svg viewBox="0 0 200 200" width="100%" style="max-width:210px;display:block;margin:auto" role="img" aria-label="Allocation chart">${g}<text x="100" y="94" text-anchor="middle" style="fill:var(--mute);font-size:12px">${esc(center[0])}</text><text x="100" y="116" text-anchor="middle" style="fill:var(--ink);font-size:18px;font-weight:650">${esc(center[1])}</text></svg>`}
const ring=(p,size=86,stroke=9,col='var(--brand)')=>{const r=(size-stroke)/2,c=2*Math.PI*r;return `<svg width="${size}" height="${size}" aria-hidden="true"><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" style="stroke:var(--card2)" stroke-width="${stroke}"/><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" style="stroke:${col}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-clamp(p,0,1))}"/></svg>`};
const barH=(p,cls='')=>`<div class="bar"><i class="${cls}" style="width:${clamp(p,0,1)*100}%"></i></div>`;
const empty=(icn,t,s,btn='')=>`<div class="empty"><span class="ei">${ic(icn,26)}</span><b>${t}</b><span>${s}</span>${btn}</div>`;

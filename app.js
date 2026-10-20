'use strict';
const KEY='easysched_v1',$=s=>document.querySelector(s),V=$('#view');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9);
const myTz=Intl.DateTimeFormat().resolvedOptions().timeZone||'America/Los_Angeles';
const TZS=[...new Set([myTz,'America/Los_Angeles','America/Denver','America/Chicago','America/New_York','Europe/London','Europe/Berlin','Asia/Kolkata','Asia/Tokyo','Australia/Sydney','UTC'])];
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function seed(){const wk={};for(let d=0;d<7;d++)wk[d]=d>0&&d<6?[['09:00','12:00'],['13:00','17:00']]:[];
 const ev=(o)=>Object.assign({id:uid(),bufB:0,bufA:0,notice:4,daily:0,questions:[],team:'none',members:[],paid:false,price:0,active:true},o);
 const s={host:{name:'Alex Rivera',email:'alex@example.com'},avail:{tz:'America/Los_Angeles',week:wk,overrides:{}},
 team:['Alex Rivera','Jordan Lee','Sam Patel'],
 events:[ev({slug:'intro-call',name:'15 Minute Intro',len:15,loc:'Zoom',locDetail:'Link sent after booking',color:'#4f46e5',questions:['What would you like to discuss?']}),
  ev({slug:'consult',name:'30 Minute Consultation',len:30,loc:'Phone',locDetail:'We will call you',color:'#f97316',bufB:10,bufA:10,daily:6,questions:['Company name','Phone number']}),
  ev({slug:'strategy',name:'Paid Strategy Session',len:60,loc:'Zoom',locDetail:'',color:'#16a34a',paid:true,price:75,notice:24}),
  ev({slug:'sales-demo',name:'Sales Demo (Round robin)',len:30,loc:'Google Meet',locDetail:'',color:'#0891b2',team:'rr',members:['Jordan Lee','Sam Patel']}),
  ev({slug:'kickoff',name:'Project Kickoff (Collective)',len:45,loc:'In person',locDetail:'100 Market St, San Francisco',color:'#9333ea',team:'collective',members:['Alex Rivera','Jordan Lee']})],
 routing:{q:'What do you need help with?',opts:[{label:'Just exploring',slug:'intro-call'},{label:'I want a consultation',slug:'consult'},{label:'Buy for my team',slug:'sales-demo'}]},
 bookings:[],outbox:[]};
 const now=Date.now(),names=[['Maria Gomez','maria@example.com'],['Ken Watanabe','ken@example.com'],['Priya Shah','priya@example.com'],['Tom Becker','tom@example.com'],['Lena Novak','lena@example.com']];
 [-9,-4,-2,2,3,6].forEach((d,i)=>{const e=s.events[i%4],t=new Date(now+d*864e5);t.setUTCHours(17+(i%3),0,0,0);const n=names[i%5];
  s.bookings.push({id:uid(),eventId:e.id,start:t.toISOString(),name:n[0],email:n[1],tz:'America/New_York',answers:{},status:i==2?'canceled':'confirmed',assigned:e.team=='rr'?e.members[i%2]:s.host.name,paid:e.paid,created:new Date(now-12*864e5).toISOString()})});
 return s}
let S;try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}if(!S)S=seed();
const save=()=>localStorage.setItem(KEY,JSON.stringify(S));save();
const toast=m=>{const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(toast.h);toast.h=setTimeout(()=>t.style.display='none',2200)};
// ---- time zone helpers
function parts(ms,tz){const o={};new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date(ms)).forEach(p=>o[p.type]=+p.value||p.value);return o}
function offset(ms,tz){const p=parts(ms,tz);return Date.UTC(p.year,p.month-1,p.day,p.hour%24,p.minute)-Math.floor(ms/6e4)*6e4}
function wall(y,m,d,h,mi,tz){const g=Date.UTC(y,m,d,h,mi);let t=g-offset(g,tz);return g-offset(t,tz)}
const ymd=(ms,tz)=>{const p=parts(ms,tz);return `${p.year}-${String(p.month).padStart(2,'0')}-${String(p.day).padStart(2,'0')}`};
const fmtT=(ms,tz)=>new Date(ms).toLocaleTimeString('en-US',{timeZone:tz,hour:'numeric',minute:'2-digit'});
const fmtD=(ms,tz)=>new Date(ms).toLocaleDateString('en-US',{timeZone:tz,weekday:'long',month:'long',day:'numeric',year:'numeric'});
const hm=s=>{const[a,b]=s.split(':');return +a*60+ +b};
function intervals(dateStr){const o=S.avail.overrides[dateStr];if(o)return o;const[y,m,d]=dateStr.split('-').map(Number);return S.avail.week[new Date(Date.UTC(y,m-1,d)).getUTCDay()]||[]}
function busy(exceptId){return S.bookings.filter(b=>b.status=='confirmed'&&b.id!==exceptId).map(b=>{const e=S.events.find(x=>x.id==b.eventId)||{len:30,bufB:0,bufA:0};const s=Date.parse(b.start);return{s:s-e.bufB*6e4,e:s+(e.len+e.bufA)*6e4,ev:b.eventId,day:ymd(s,S.avail.tz)}})}
// all slot start times (ms) for event across host dates
function slotsFor(ev,fromMs,toMs,exceptId){const tz=S.avail.tz,out=[],bz=busy(exceptId),min=Date.now()+ev.notice*36e5;
 for(let t=fromMs-864e5;t<toMs+864e5;t+=864e5){const ds=ymd(t,tz);if(out.some(o=>o.ds==ds))continue;const[y,m,d]=ds.split('-').map(Number);
  const cnt=bz.filter(b=>b.ev==ev.id&&b.day==ds).length;if(ev.daily&&cnt>=ev.daily)continue;
  for(const[a,b]of intervals(ds)){for(let mi=hm(a);mi+ev.len<=hm(b);mi+=ev.len){const s=wall(y,m-1,d,Math.floor(mi/60),mi%60,tz),e=s+ev.len*6e4;
   if(s<min||s<fromMs||s>=toMs)continue;const sb=s-ev.bufB*6e4,eb=e+ev.bufA*6e4;if(bz.some(x=>sb<x.e&&eb>x.s))continue;out.push({ds,s})}}}
 return out.map(o=>o.s)}
// ---- email simulation
function mail(to,subject,body,when){S.outbox.unshift({id:uid(),to,subject,body,at:when||new Date().toISOString(),status:when?'scheduled':'sent'})}
function notify(kind,b){const e=S.events.find(x=>x.id==b.eventId),st=Date.parse(b.start),base=location.href.split('#')[0];
 const when=`${fmtD(st,b.tz)} at ${fmtT(st,b.tz)} (${b.tz})`;
 const links=`Reschedule: ${base}#/reschedule/${b.id}\nCancel: ${base}#/cancel/${b.id}`;
 if(kind=='new'){mail(b.email,`Confirmed: ${e.name} with ${S.host.name}`,`Hi ${b.name},\n\nYou're booked for ${e.name} on ${when}.\nLocation: ${e.loc} ${e.locDetail||''}\n\n${links}`);
  mail(S.host.email,`New booking: ${b.name} – ${e.name}`,`${b.name} <${b.email}> booked ${e.name} on ${fmtD(st,S.avail.tz)} ${fmtT(st,S.avail.tz)}. Assigned: ${b.assigned}`);
  mail(b.email,`Reminder: ${e.name} tomorrow`,`Hi ${b.name}, a reminder that ${e.name} is on ${when}.\n\n${links}`,new Date(st-864e5).toISOString())}
 if(kind=='res'){mail(b.email,`Rescheduled: ${e.name}`,`Hi ${b.name}, your meeting is now ${when}.\n\n${links}`);mail(S.host.email,`Rescheduled: ${b.name}`,`${b.name} moved ${e.name} to ${fmtD(st,S.avail.tz)} ${fmtT(st,S.avail.tz)}.`)}
 if(kind=='can'){mail(b.email,`Canceled: ${e.name}`,`Hi ${b.name}, your ${e.name} on ${when} was canceled.${b.reason?'\nReason: '+b.reason:''}`);mail(S.host.email,`Canceled: ${b.name}`,`${b.name} canceled ${e.name}.`);
  S.outbox=S.outbox.filter(m=>!(m.status=='scheduled'&&m.to==b.email&&m.subject.startsWith('Reminder: '+e.name)))}}
// ---- sortable tables (standing rule: every column sortable)
function sortable(tbl){tbl.querySelectorAll('th').forEach((th,i)=>th.onclick=()=>{const dir=th.classList.contains('asc')?-1:1;tbl.querySelectorAll('th').forEach(x=>x.classList.remove('asc','desc'));th.classList.add(dir>0?'asc':'desc');
 const tb=tbl.tBodies[0],rows=[...tb.rows];rows.sort((a,b)=>{const x=a.cells[i].dataset.v??a.cells[i].innerText,y=b.cells[i].dataset.v??b.cells[i].innerText;const nx=parseFloat(x),ny=parseFloat(y);return(!isNaN(nx)&&!isNaN(ny)&&/^[-\d.]+$/.test(x)&&/^[-\d.]+$/.test(y)?nx-ny:String(x).localeCompare(y))*dir});rows.forEach(r=>tb.appendChild(r))})}
// ---- pages
const P={};
P.landing=()=>`<section class="hero"><div><h1>Booking links that <span class="grad">just work</span> for a fraction of the price.</h1>
<p>Share one link, let people pick a time in their own time zone, and skip the email back-and-forth. Unlimited event types on the free plan.</p>
<div class="row"><a class="btn" href="#/app">Try the dashboard</a><a class="btn ghost" href="#/book/intro-call">See a booking page</a><a class="btn ghost" href="#/pricing">Pricing</a></div></div>
<div class="card"><div class="mut">Preview</div><h3 style="margin:6px 0">30 Minute Consultation</h3><div class="mut">⏱ 30 min · 📞 Phone</div><div class="row" style="margin-top:14px">${['9:00am','9:40am','10:20am','1:00pm','1:40pm'].map(t=>`<span class="slot">${t}</span>`).join('')}</div></div></section>
<div class="grid3">${[['🗓','Event types','Lengths, locations, buffers, notice and daily limits per event.'],['🌍','Time-zone smart','Invitees see times in their own zone automatically.'],['🔁','Reschedule & cancel','Every confirmation includes self-service links.'],['👥','Team scheduling','Round-robin and collective events plus routing forms.'],['💳','Payments','Collect a fee at booking (Stripe, demo here).'],['🧩','Embed anywhere','Copy one snippet onto your website.']].map(f=>`<div class="card feat"><div style="font-size:26px">${f[0]}</div><h3>${f[1]}</h3><p>${f[2]}</p></div>`).join('')}</div>`;
P.pricing=()=>`<h1 style="text-align:center">Simple pricing</h1><p class="mut" style="text-align:center">Roughly half of what the big names charge.</p><div class="grid3">
${[['Free','$0','forever',['Unlimited event types','1 calendar','Booking page & embed','Email confirmations']],['Pro','$5','per month',['Everything in Free','Reminders & workflows','Custom questions','Payments via Stripe','Remove branding']],['Teams','$9','per seat / month',['Everything in Pro','Round-robin & collective','Routing forms','Team admin']]].map((p,i)=>`<div class="card price ${i==1?'hl':''}"><h2>${p[0]}</h2><div class="amt">${p[1]}</div><div class="mut">${p[2]}</div><ul>${p[3].map(x=>`<li>${x}</li>`).join('')}</ul><a class="btn" href="#/app">Start free</a></div>`).join('')}</div>
<p class="mut" style="text-align:center;margin-top:20px">Demo pricing only. No payment is collected on this site.</p>`;
P.terms=()=>`<div class="card"><h1>Terms &amp; Privacy</h1><p style="background:#fef3c7;padding:12px;border-radius:9px"><b>This is a demo. No data leaves your browser.</b> Everything you enter is kept in your browser's localStorage on this device only. Nothing is sent to a server.</p>
<h3>Terms</h3><p>Easy Scheduling is provided as-is for demonstration. No real emails are sent; the Outbox only simulates them. The "Stripe (demo)" option does not collect or process any payment.</p>
<h3>Privacy</h3><p>We do not collect, store or share personal information. Clearing your browser data deletes everything. You can also reset the demo below.</p><button class="btn danger" id="reset">Reset demo data</button></div>`;
const side=a=>`<aside class="side">${[['app','Event types'],['availability','Availability'],['bookings','Bookings'],['outbox','Outbox'],['team','Team & routing'],['embed','Embed']].map(x=>`<a href="#/${x[0]}" class="${a==x[0]?'on':''}">${x[1]}</a>`).join('')}</aside>`;
const shell=(a,html)=>`<div class="layout">${side(a)}<section>${html}</section></div>`;
P.app=()=>shell('app',`<div class="row" style="justify-content:space-between"><h2>Event types</h2><a class="btn" href="#/event/new" id="newEvent">+ New event type</a></div>
<div class="grid3">${S.events.map(e=>`<div class="card evt" style="--c:${e.color}"><h3>${esc(e.name)}</h3><div class="mut">${e.len} min · ${esc(e.loc)}${e.team!='none'?' · '+(e.team=='rr'?'Round robin':'Collective'):''}${e.paid?' · $'+e.price:''}</div>
<div class="mut">/${esc(e.slug)}</div><div class="row" style="margin-top:12px"><a class="btn sm" href="#/book/${e.slug}">View page</a><a class="btn sm ghost" href="#/event/${e.id}">Edit</a><button class="btn sm ghost" data-copy="${e.slug}">Copy link</button></div></div>`).join('')}</div>`);
P.event=id=>{const e=id=='new'?{id:'',name:'',slug:'',len:30,loc:'Zoom',locDetail:'',bufB:0,bufA:0,notice:4,daily:0,color:'#4f46e5',questions:[],team:'none',members:[],paid:false,price:0}:S.events.find(x=>x.id==id);if(!e)return'Not found';
 return shell('app',`<h2>${id=='new'?'New':'Edit'} event type</h2><form class="card" id="evf"><div class="grid2">
<div><label>Name</label><input name="name" required value="${esc(e.name)}"></div><div><label>URL slug</label><input name="slug" value="${esc(e.slug)}" placeholder="auto from name"></div>
<div><label>Length (minutes)</label><select name="len">${[15,20,30,45,60,90].map(n=>`<option ${n==e.len?'selected':''}>${n}</option>`).join('')}</select></div>
<div><label>Location</label><select name="loc">${['Zoom','Google Meet','Microsoft Teams','Phone','In person','Custom'].map(n=>`<option ${n==e.loc?'selected':''}>${n}</option>`).join('')}</select></div>
<div><label>Location details</label><input name="locDetail" value="${esc(e.locDetail)}"></div><div><label>Colour</label><input type="color" name="color" value="${e.color}"></div>
<div><label>Buffer before (min)</label><input type="number" min="0" name="bufB" value="${e.bufB}"></div><div><label>Buffer after (min)</label><input type="number" min="0" name="bufA" value="${e.bufA}"></div>
<div><label>Minimum notice (hours)</label><input type="number" min="0" name="notice" value="${e.notice}"></div><div><label>Daily limit (0 = none)</label><input type="number" min="0" name="daily" value="${e.daily}"></div>
<div><label>Team type</label><select name="team"><option value="none">Just me</option><option value="rr" ${e.team=='rr'?'selected':''}>Round robin</option><option value="collective" ${e.team=='collective'?'selected':''}>Collective (all attend)</option></select></div>
<div><label>Team members</label>${S.team.map(m=>`<label style="font-weight:400;display:inline-flex;gap:6px;margin-right:10px"><input type="checkbox" name="mem" value="${esc(m)}" ${e.members.includes(m)?'checked':''}>${esc(m)}</label>`).join('')}</div>
<div><label>Payment</label><label style="font-weight:400;display:flex;gap:8px"><input type="checkbox" name="paid" ${e.paid?'checked':''}> Require payment via Stripe (demo)</label></div><div><label>Price (USD)</label><input type="number" min="0" name="price" value="${e.price}"></div>
</div><label>Custom questions (one per line)</label><textarea name="questions" rows="3">${esc(e.questions.join('\n'))}</textarea>
<div class="row" style="margin-top:14px"><button class="btn" id="saveEvent">Save</button>${id!='new'?'<button type="button" class="btn danger" id="delEvent">Delete</button>':''}<a class="btn ghost" href="#/app">Back</a></div></form>`)};
P.availability=()=>shell('availability',`<h2>Availability</h2><div class="card"><label>Time zone</label><select id="tz">${TZS.map(t=>`<option ${t==S.avail.tz?'selected':''}>${t}</option>`).join('')}</select>
<h3>Weekly hours</h3>${DAYS.map((n,d)=>`<div class="day"><label style="display:flex;gap:6px;margin:0"><input type="checkbox" data-on="${d}" ${S.avail.week[d].length?'checked':''}>${n}</label><div>${S.avail.week[d].length?S.avail.week[d].map((iv,i)=>`<div class="iv"><input type="time" data-d="${d}" data-i="${i}" data-k="0" value="${iv[0]}"> – <input type="time" data-d="${d}" data-i="${i}" data-k="1" value="${iv[1]}"><button class="btn sm ghost" data-rm="${d},${i}">✕</button></div>`).join('')+`<button class="btn sm ghost" data-add="${d}">+ Add hours</button>`:'<span class="mut">Unavailable</span>'}</div></div>`).join('')}
<h3>Date overrides</h3><div class="row"><input type="date" id="odate" style="width:170px"><input type="time" id="os" value="10:00" style="width:120px"><input type="time" id="oe" value="14:00" style="width:120px"><button class="btn sm" id="oadd">Set hours</button><button class="btn sm ghost" id="ooff">Mark unavailable</button></div>
<table style="margin-top:10px" id="otbl"><thead><tr><th>Date</th><th>Hours</th><th>Remove</th></tr></thead><tbody>${Object.entries(S.avail.overrides).map(([d,v])=>`<tr><td>${d}</td><td>${v.length?v.map(x=>x.join('–')).join(', '):'Unavailable'}</td><td data-v="x"><button class="btn sm ghost" data-orm="${d}">Remove</button></td></tr>`).join('')}</tbody></table></div>`);
function bookRows(list){return list.map(b=>{const e=S.events.find(x=>x.id==b.eventId)||{name:'(deleted)'},s=Date.parse(b.start);return `<tr><td data-v="${s}">${fmtD(s,S.avail.tz).replace(/^\w+, /,'')} ${fmtT(s,S.avail.tz)}</td><td>${esc(e.name)}</td><td>${esc(b.name)}</td><td>${esc(b.email)}</td><td>${esc(b.assigned)}</td><td>${b.paid?'Paid (demo)':'—'}</td><td><span class="tag ${b.status=='confirmed'?'ok':'bad'}">${b.status}</span></td><td data-v="${b.status}">${b.status=='confirmed'&&s>Date.now()?`<a href="#/reschedule/${b.id}">Reschedule</a> · <a href="#/cancel/${b.id}">Cancel</a>`:''}</td></tr>`}).join('')||'<tr><td colspan="8" class="mut">None</td></tr>'}
P.bookings=()=>{const now=Date.now(),up=S.bookings.filter(b=>Date.parse(b.start)>=now).sort((a,b)=>a.start<b.start?-1:1),past=S.bookings.filter(b=>Date.parse(b.start)<now).sort((a,b)=>a.start>b.start?-1:1);
 const th='<thead><tr><th>When</th><th>Event</th><th>Invitee</th><th>Email</th><th>Host</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead>';
 return shell('bookings',`<h2>Bookings</h2><p class="mut">Times in ${S.avail.tz}. Click any column header to sort.</p><h3>Upcoming</h3><table class="sort" id="upTbl">${th}<tbody>${bookRows(up)}</tbody></table><h3>Past</h3><table class="sort">${th}<tbody>${bookRows(past)}</tbody></table>`)};
P.outbox=()=>shell('outbox',`<h2>Outbox <span class="mut">(simulated, nothing is actually sent)</span></h2>${S.outbox.map(m=>`<div class="card mail"><div class="row" style="justify-content:space-between"><b>${esc(m.subject)}</b><span class="tag ${m.status=='sent'?'ok':''}">${m.status=='sent'?'Sent':'Scheduled reminder'} · ${new Date(m.at).toLocaleString()}</span></div><div class="mut">To: ${esc(m.to)}</div><pre>${esc(m.body)}</pre></div>`).join('')||'<p class="mut">No emails yet. Book a meeting to see confirmations and reminders here.</p>'}`);
P.team=()=>shell('team',`<h2>Team &amp; routing</h2><div class="grid2"><div class="card"><h3>Team members</h3><table class="sort"><thead><tr><th>Name</th><th>Upcoming bookings</th></tr></thead><tbody>${S.team.map(m=>`<tr><td>${esc(m)}</td><td>${S.bookings.filter(b=>b.assigned==m&&b.status=='confirmed'&&Date.parse(b.start)>Date.now()).length}</td></tr>`).join('')}</tbody></table>
<div class="row" style="margin-top:10px"><input id="tname" placeholder="Add member name" style="flex:1"><button class="btn sm" id="tadd">Add</button></div><p class="mut">Round robin assigns the member with the fewest upcoming bookings. Collective events book everyone selected.</p></div>
<div class="card"><h3>Routing form</h3><label>Question</label><input id="rq" value="${esc(S.routing.q)}">${S.routing.opts.map((o,i)=>`<div class="row" style="margin-top:6px"><input data-rl="${i}" value="${esc(o.label)}" style="flex:1"><select data-rs="${i}" style="flex:1">${S.events.map(e=>`<option value="${e.slug}" ${e.slug==o.slug?'selected':''}>${esc(e.name)}</option>`).join('')}</select></div>`).join('')}
<div class="row" style="margin-top:10px"><button class="btn sm ghost" id="radd">+ Option</button><button class="btn sm" id="rsave">Save</button><a class="btn sm ghost" href="#/route">Open form</a></div></div></div>`);
P.embed=()=>{const base=location.href.split('#')[0];return shell('embed',`<h2>Embed on your site</h2>${S.events.slice(0,2).map(e=>`<div class="card" style="margin-bottom:12px"><h3>${esc(e.name)}</h3><div class="code">&lt;iframe src="${base}#/book/${e.slug}" width="100%" height="700" style="border:0"&gt;&lt;/iframe&gt;</div><p class="mut">Or link: ${base}#/book/${e.slug}</p></div>`).join('')}`)};
P.route=()=>`<div class="card" style="max-width:520px;margin:auto"><h2>${esc(S.routing.q)}</h2>${S.routing.opts.map(o=>`<a class="slot" style="display:block;margin:8px 0;text-decoration:none" href="#/book/${o.slug}">${esc(o.label)}</a>`).join('')}</div>`;
// booking page
let BK={};
P.book=(slug,resId)=>{const e=S.events.find(x=>x.slug==slug);if(!e)return'<div class="card">Event not found.</div>';
 const res=resId&&S.bookings.find(b=>b.id==resId);BK={e,res,tz:BK.e&&BK.e.id==e.id&&BK.tz||(res&&res.tz)||myTz,m:BK.e&&BK.e.id==e.id?BK.m:null,sel:null};
 if(!BK.m){const n=new Date();BK.m=[n.getFullYear(),n.getMonth()]}
 return `<div class="book" id="bookPage"><div class="info"><div class="mut">${esc(S.host.name)}${e.team!='none'?' · Team':''}</div><h2 style="margin:6px 0">${esc(e.name)}</h2><div class="mut">⏱ ${e.len} min</div><div class="mut">📍 ${esc(e.loc)} ${esc(e.locDetail)}</div>${e.paid?`<div class="mut">💳 $${e.price} · Stripe (demo)</div>`:''}${res?`<p class="tag">Rescheduling: ${fmtD(Date.parse(res.start),res.tz)} ${fmtT(Date.parse(res.start),res.tz)}</p>`:''}
<label>Your time zone</label><select id="itz">${[...new Set([BK.tz,...TZS])].map(t=>`<option ${t==BK.tz?'selected':''}>${t}</option>`).join('')}</select></div>
<div id="calWrap"></div><div id="slotWrap"><div class="mut">Pick a date to see times.</div></div></div>`};
function drawCal(){const{e,tz}=BK,[y,m]=BK.m,first=Date.UTC(y,m,1)-14*36e5,last=Date.UTC(y,m+1,1)+14*36e5;
 const all=slotsFor(e,Math.max(first,Date.now()),last,BK.res&&BK.res.id);BK.byDay={};all.forEach(s=>{(BK.byDay[ymd(s,tz)]??=[]).push(s)});
 const start=new Date(y,m,1).getDay(),n=new Date(y,m+1,0).getDate();let h=`<div class="row" style="justify-content:space-between"><button class="btn sm ghost" id="pm">‹</button><b>${new Date(y,m,1).toLocaleDateString('en-US',{month:'long',year:'numeric'})}</b><button class="btn sm ghost" id="nm">›</button></div><div class="cal" style="margin-top:10px">${DAYS.map(d=>`<b>${d[0]}</b>`).join('')}${'<span></span>'.repeat(start)}`;
 for(let d=1;d<=n;d++){const ds=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`,av=BK.byDay[ds];h+=`<button class="${av?'av':''} ${BK.sel==ds?'sel':''}" ${av?`data-ds="${ds}"`:'disabled'}>${d}</button>`}
 $('#calWrap').innerHTML=h+'</div>'}
function drawSlots(){const l=BK.byDay[BK.sel]||[];$('#slotWrap').innerHTML=`<b>${BK.sel?new Date(BK.sel+'T12:00').toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'}):''}</b><div class="slots" style="margin-top:10px">${l.map(s=>`<button class="slot" data-s="${s}">${fmtT(s,BK.tz)}</button>`).join('')||'<span class="mut">No times</span>'}</div>`}
function bookForm(s){const{e,res,tz}=BK;$('#bookPage').innerHTML=`<div class="info"><h2>${esc(e.name)}</h2><div class="mut">📅 ${fmtD(s,tz)}<br>🕑 ${fmtT(s,tz)} – ${fmtT(s+e.len*6e4,tz)} (${tz})</div><button class="btn sm ghost" id="back" style="margin-top:12px">‹ Back</button></div>
<div style="grid-column:span 2"><form id="bf">${res?`<p>Rescheduling for <b>${esc(res.name)}</b></p><label>Reason (optional)</label><input name="reason">`:`<label>Name</label><input name="name" required><label>Email</label><input type="email" name="email" required>${e.questions.map((q,i)=>`<label>${esc(q)}</label><input name="q${i}">`).join('')}`}
${e.paid&&!res?`<div class="card" style="margin-top:12px"><b>Payment: $${e.price}</b> <span class="tag">Stripe (demo)</span><label>Card number</label><input value="4242 4242 4242 4242" disabled><p class="mut">Demo only: no card is charged and nothing is collected.</p></div>`:''}
<button class="btn" style="margin-top:14px" id="confirmBtn">${res?'Confirm new time':e.paid?'Pay $'+e.price+' (demo) & schedule':'Schedule event'}</button></form></div>`;
 $('#back').onclick=()=>route();$('#bf').onsubmit=ev=>{ev.preventDefault();const f=new FormData(ev.target);
  if(slotsFor(e,s,s+1,res&&res.id).indexOf(s)<0){toast('That time was just taken');return route()}
  if(res){res.start=new Date(s).toISOString();res.tz=tz;res.reason=f.get('reason');notify('res',res);save();location.hash='#/confirmed/'+res.id;return}
  let assigned=S.host.name;if(e.team=='rr'&&e.members.length){const c=m=>S.bookings.filter(b=>b.assigned==m&&b.status=='confirmed'&&Date.parse(b.start)>Date.now()).length;assigned=[...e.members].sort((a,b)=>c(a)-c(b))[0]}if(e.team=='collective')assigned=e.members.join(' + ')||S.host.name;
  const b={id:uid(),eventId:e.id,start:new Date(s).toISOString(),name:f.get('name'),email:f.get('email'),tz,answers:Object.fromEntries(e.questions.map((q,i)=>[q,f.get('q'+i)])),status:'confirmed',assigned,paid:e.paid,created:new Date().toISOString()};
  S.bookings.push(b);notify('new',b);save();location.hash='#/confirmed/'+b.id}}
const gfmt=ms=>new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
P.confirmed=id=>{const b=S.bookings.find(x=>x.id==id);if(!b)return'Not found';const e=S.events.find(x=>x.id==b.eventId),s=Date.parse(b.start),en=s+e.len*6e4;
 const g=`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.name)}&dates=${gfmt(s)}/${gfmt(en)}&details=${encodeURIComponent('Booked with Easy Scheduling')}&location=${encodeURIComponent(e.loc+' '+e.locDetail)}`;
 const o=`https://outlook.live.com/calendar/0/deeplink/compose?subject=${encodeURIComponent(e.name)}&startdt=${new Date(s).toISOString()}&enddt=${new Date(en).toISOString()}&location=${encodeURIComponent(e.loc)}`;
 return `<div class="card" style="max-width:620px;margin:auto;text-align:center" id="confirmCard"><div style="font-size:44px">✅</div><h2>${b.status=='canceled'?'Canceled':'You are scheduled'}</h2><p>A confirmation was added to the <a href="#/outbox">Outbox</a> (simulated).</p>
<div class="card" style="text-align:left"><b>${esc(e.name)}</b><div class="mut">with ${esc(b.assigned)}</div><div>📅 ${fmtD(s,b.tz)}</div><div>🕑 ${fmtT(s,b.tz)} – ${fmtT(en,b.tz)} (${b.tz})</div><div>📍 ${esc(e.loc)} ${esc(e.locDetail)}</div>${b.paid?'<div>💳 Paid $'+e.price+' (Stripe demo, nothing charged)</div>':''}</div>
<div class="row" style="justify-content:center;margin-top:14px"><button class="btn" id="ics">Download .ics</button><a class="btn ghost" target="_blank" rel="noopener" href="${g}">Add to Google</a><a class="btn ghost" target="_blank" rel="noopener" href="${o}">Add to Outlook</a></div>
<p style="margin-top:16px"><a href="#/reschedule/${b.id}" id="resLink">Reschedule</a> · <a href="#/cancel/${b.id}" id="canLink">Cancel</a></p></div>`};
P.cancel=id=>{const b=S.bookings.find(x=>x.id==id);if(!b)return'Not found';const e=S.events.find(x=>x.id==b.eventId),s=Date.parse(b.start);
 if(b.status=='canceled')return `<div class="card" style="max-width:520px;margin:auto" id="canceledCard"><h2>Meeting canceled</h2><p>${esc(e.name)} on ${fmtD(s,b.tz)} ${fmtT(s,b.tz)} has been canceled. Notices were added to the Outbox.</p><a class="btn" href="#/book/${e.slug}">Book a new time</a></div>`;
 return `<div class="card" style="max-width:520px;margin:auto"><h2>Cancel meeting?</h2><p>${esc(e.name)} with ${esc(b.assigned)}<br>${fmtD(s,b.tz)} ${fmtT(s,b.tz)}</p><label>Reason (optional)</label><input id="creason"><div class="row" style="margin-top:12px"><button class="btn danger" id="doCancel">Cancel meeting</button><a class="btn ghost" href="#/confirmed/${b.id}">Keep it</a></div></div>`};
// ---- router
function route(){const h=location.hash.slice(2)||'',[p,a]=h.split('/');scrollTo(0,0);let html;
 if(p=='book'||p=='reschedule'){const r=p=='reschedule'&&S.bookings.find(b=>b.id==a);html=P.book(r?S.events.find(e=>e.id==r.eventId).slug:a,r&&r.id)}
 else html=(P[{'':'landing'}[p]||p]||P.landing)(a);V.innerHTML=html;bind(p,a)}
function bind(p,a){document.querySelectorAll('table.sort').forEach(sortable);if($('#otbl'))sortable($('#otbl'));
 document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{const u=location.href.split('#')[0]+'#/book/'+b.dataset.copy;navigator.clipboard?.writeText(u).catch(()=>{});toast('Link copied')});
 if($('#reset'))$('#reset').onclick=()=>{localStorage.removeItem(KEY);S=seed();save();toast('Demo reset')};
 if($('#evf')){$('#evf').onsubmit=ev=>{ev.preventDefault();const f=new FormData(ev.target);let e=S.events.find(x=>x.id==a);if(!e){e={id:uid(),active:true};S.events.push(e)}
  Object.assign(e,{name:f.get('name'),slug:(f.get('slug')||f.get('name')).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||e.id,len:+f.get('len'),loc:f.get('loc'),locDetail:f.get('locDetail'),color:f.get('color'),bufB:+f.get('bufB'),bufA:+f.get('bufA'),notice:+f.get('notice'),daily:+f.get('daily'),team:f.get('team'),members:f.getAll('mem'),paid:!!f.get('paid'),price:+f.get('price'),questions:f.get('questions').split('\n').map(s=>s.trim()).filter(Boolean)});
  if(S.events.filter(x=>x.slug==e.slug).length>1)e.slug+='-'+e.id.slice(0,3);save();toast('Saved');location.hash='#/app'};
  if($('#delEvent'))$('#delEvent').onclick=()=>{if(confirm('Delete this event type?')){S.events=S.events.filter(x=>x.id!=a);save();location.hash='#/app'}}}
 if(p=='availability'){const W=S.avail.week,re=()=>{save();route()};$('#tz').onchange=e=>{S.avail.tz=e.target.value;save();toast('Time zone saved')};
  document.querySelectorAll('[data-on]').forEach(c=>c.onchange=()=>{W[c.dataset.on]=c.checked?[['09:00','17:00']]:[];re()});
  document.querySelectorAll('[data-k]').forEach(i=>i.onchange=()=>{W[i.dataset.d][i.dataset.i][i.dataset.k]=i.value;save();toast('Saved')});
  document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{W[b.dataset.add].push(['18:00','19:00']);re()});
  document.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{const[d,i]=b.dataset.rm.split(',');W[d].splice(i,1);re()});
  $('#oadd').onclick=()=>{const d=$('#odate').value;if(!d)return toast('Pick a date');S.avail.overrides[d]=[[$('#os').value,$('#oe').value]];re()};
  $('#ooff').onclick=()=>{const d=$('#odate').value;if(!d)return toast('Pick a date');S.avail.overrides[d]=[];re()};
  document.querySelectorAll('[data-orm]').forEach(b=>b.onclick=()=>{delete S.avail.overrides[b.dataset.orm];re()})}
 if(p=='team'){$('#tadd').onclick=()=>{const n=$('#tname').value.trim();if(n&&!S.team.includes(n)){S.team.push(n);save();route()}};
  $('#radd').onclick=()=>{S.routing.opts.push({label:'New option',slug:S.events[0].slug});save();route()};
  $('#rsave').onclick=()=>{S.routing.q=$('#rq').value;document.querySelectorAll('[data-rl]').forEach(i=>S.routing.opts[i.dataset.rl].label=i.value);document.querySelectorAll('[data-rs]').forEach(i=>S.routing.opts[i.dataset.rs].slug=i.value);save();toast('Routing form saved')}}
 if($('#bookPage')){const go=()=>{drawCal();if(BK.sel)drawSlots();bindCal()};function bindCal(){$('#pm').onclick=()=>{let[y,m]=BK.m;m--;if(m<0){m=11;y--}BK.m=[y,m];BK.sel=null;go()};$('#nm').onclick=()=>{let[y,m]=BK.m;m++;if(m>11){m=0;y++}BK.m=[y,m];BK.sel=null;go()};
   document.querySelectorAll('[data-ds]').forEach(b=>b.onclick=()=>{BK.sel=b.dataset.ds;drawCal();drawSlots();bindCal()});document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>bookForm(+b.dataset.s))}
  $('#itz').onchange=e=>{BK.tz=e.target.value;BK.sel=null;go()};go()}
 if($('#ics'))$('#ics').onclick=()=>{const b=S.bookings.find(x=>x.id==a),e=S.events.find(x=>x.id==b.eventId),s=Date.parse(b.start);
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Easy Scheduling//Demo//EN','BEGIN:VEVENT','UID:'+b.id+'@easy-scheduling','DTSTAMP:'+gfmt(Date.now()),'DTSTART:'+gfmt(s),'DTEND:'+gfmt(s+e.len*6e4),'SUMMARY:'+e.name,'LOCATION:'+e.loc+' '+e.locDetail,'DESCRIPTION:With '+b.assigned,'END:VEVENT','END:VCALENDAR'].join('\r\n');
  const u=URL.createObjectURL(new Blob([ics],{type:'text/calendar'})),l=document.createElement('a');l.href=u;l.download='meeting.ics';l.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
 if($('#doCancel'))$('#doCancel').onclick=()=>{const b=S.bookings.find(x=>x.id==a);b.status='canceled';b.reason=$('#creason').value;notify('can',b);save();route()}}
addEventListener('hashchange',route);route();


import { formatHour, formatRupees } from './format.js';
const $=id=>document.getElementById(id);
const els={pick:$('pick'),venue:$('venue'),date:$('date'),print:$('print'),title:$('title'),status:$('status'),totals:$('totals'),
 thead:document.querySelector('#sheet thead'),tbody:document.querySelector('#sheet tbody'),payDialog:$('pay-dialog'),payForm:$('pay-form'),
 paySummary:$('pay-summary'),payAmount:$('pay-amount'),payError:$('pay-error'),payCancel:$('pay-cancel')};
let paying=null;
async function api(method,path,body){const res=await fetch(path,{method,headers:body===undefined?{}:{'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 const txt=await res.text();const data=txt?JSON.parse(txt):null;if(!res.ok)throw new Error(data?.error?.message||`Request failed (${res.status})`);return data;}
const el=(tag,attrs={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v);}for(const c of children)if(c!==null&&c!==undefined)n.append(c);return n;};
function renderTotals(t){const items=[['Bookings',t.bookings],['Arrived',t.arrived],['No-show',t.noShow],['Value',formatRupees(t.amountPaise)],['Paid',formatRupees(t.paidPaise)],['Still due',formatRupees(t.duePaise)]];
 els.totals.replaceChildren(...items.map(([label,value])=>el('div',{},el('span',{},label),el('strong',{},String(value)))));}
function bookingCell(b){const state=b.checkin?el('span',{class:`checkin ${b.checkin}`},b.checkin==='arrived'?'Arrived':'No-show'):el('span',{class:'checkin'},'Not checked in');
 const actions=el('div',{class:'cell-actions'});
 if(b.checkin)actions.append(el('button',{type:'button',onclick:()=>checkin(b,null)},'Undo'));
 else {actions.append(el('button',{type:'button',onclick:()=>checkin(b,'arrived')},'Arrived'),el('button',{type:'button',onclick:()=>checkin(b,'no_show')},'No-show'));}
 if(b.duePaise>0)actions.append(el('button',{type:'button',onclick:()=>openPayment(b)},'Take payment'));
 return el('div',{class:'booking'},el('span',{class:'who'},b.name),el('span',{},`Phone ending ${b.phoneLast4}`),
 el('span',{class:`badge ${b.source}`},b.source),el('span',{class:'money'},`Amount ${formatRupees(b.amountPaise)} · Paid ${formatRupees(b.paidPaise)} · `,el('span',{class:'due'},`Due ${formatRupees(b.duePaise)}`)),state,actions);}
function renderSheet(day){els.title.textContent=`${day.venue.name} - ${day.weekday} ${day.date}`;els.status.textContent=day.closed?'This venue is closed on this date.':'';
 renderTotals(day.totals);els.thead.replaceChildren();els.tbody.replaceChildren();
 const head=el('tr',{},el('th',{class:'time'},'Time'),...day.pitches.map(p=>el('th',{},p.label)));
 els.thead.append(head);
 if(day.closed)return;
 for(const r of day.rows){const tr=el('tr',{},el('th',{class:'time'},`${r.start}–${r.end}`));
  for(const b of r.cells){const td=el('td');if(b)td.append(bookingCell(b));else{td.className='free';td.textContent='free';}tr.append(td);}els.tbody.append(tr);}
}
async function loadDay(){const params=new URLSearchParams({venue:els.venue.value,date:els.date.value});history.replaceState(null,'',`?${params}`);els.status.textContent='Loading...';
 try{renderSheet(await api('GET',`/api/desk/day?${params}`));}catch(err){els.status.textContent=err.message;}}
async function checkin(b,status){els.status.textContent='Saving...';try{await api('POST',`/api/desk/bookings/${b.id}/checkin`,{status});await loadDay();}catch(err){els.status.textContent=err.message;}}
function openPayment(b){paying=b;els.paySummary.textContent=`${b.name}: ${formatRupees(b.duePaise)} still due.`;els.payAmount.value='';els.payError.textContent='';els.payDialog.showModal();els.payAmount.focus();}
els.payForm.addEventListener('submit',async event=>{event.preventDefault();if(event.submitter?.value!=='save')return;if(!paying)return;
 const amount=Number(els.payAmount.value);const method=els.payForm.querySelector('input[name="method"]:checked').value;
 try{await api('POST',`/api/desk/bookings/${paying.id}/payments`,{amountPaise:Math.round(amount*100),method});els.payDialog.close();paying=null;await loadDay();}
 catch(err){els.payError.textContent=err.message;}});
els.payCancel.addEventListener('click',()=>els.payDialog.close());
els.pick.addEventListener('submit',e=>{e.preventDefault();loadDay();});els.print.addEventListener('click',()=>window.print());
const {venues}=await api('GET','/api/venues');for(const v of venues)els.venue.append(el('option',{value:v.id},v.name));
const params=new URLSearchParams(location.search);els.venue.value=params.get('venue')||'VN';els.date.value=params.get('date')||new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());loadDay();

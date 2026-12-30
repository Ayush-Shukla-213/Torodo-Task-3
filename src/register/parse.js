
import { normalisePhone } from '../phone.js';
import { isValidDate } from '../ist.js';

const MONTHS = {jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12};
function iso(y,m,d) {
  const s=`${String(y).padStart(4,'0')}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  return isValidDate(s) ? s : null;
}
export function parseDate(text) {
  if (typeof text !== 'string') return null;
  const s=text.trim().toLowerCase().replace(/,/g,'').replace(/\s+/g,' ');
  let m;
  if ((m=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) return iso(+m[1],+m[2],+m[3]);
  if ((m=/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/.exec(s))) return iso(m[3].length===2?2000+ +m[3]:+m[3],+m[2],+m[1]);
  const monthPattern='(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  if ((m=new RegExp('^(\\d{1,2})[ -]'+monthPattern+'(?:[ -](\\d{2}|\\d{4}))?$','i').exec(s))) {
    const mon=MONTHS[m[2].slice(0,4)==='sept'?'sept':m[2].slice(0,3)];
    const y=m[3]?(m[3].length===2?2000+ +m[3]:+m[3]):(mon===12?2026:mon===1?2027:null);
    return y?iso(y,mon,+m[1]):null;
  }
  if ((m=new RegExp('^'+monthPattern+'[ -](\\d{1,2})(?:[ -](\\d{2}|\\d{4}))?$','i').exec(s))) {
    const mon=MONTHS[m[1].slice(0,4)==='sept'?'sept':m[1].slice(0,3)];
    const y=m[3]?(m[3].length===2?2000+ +m[3]:+m[3]):(mon===12?2026:mon===1?2027:null);
    return y?iso(y,mon,+m[2]):null;
  }
  return null;
}
function hourValue(h, suffix) {
  h=Number(h);
  if (suffix) { if(h<1||h>12)return null; return suffix==='am'?(h===12?0:h):(h===12?12:h+12); }
  return h>=0&&h<=24?h:null;
}
export function parseTimeRange(text) {
  if(typeof text!=='string') return null;
  let s=text.trim().toLowerCase().replace(/noon/g,'pm').replace(/[–—]/g,'-').replace(/\bto\b/g,'-').replace(/\s+/g,' ');
  const re=/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s*-\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?$/;
  const m=re.exec(s); if(!m) return null;
  if((m[2]&&m[2]!=='00')||(m[5]&&m[5]!=='00')) return null;
  const hasEnd=m[4]!==undefined, aSuffix=m[3], bSuffix=m[6];
  let start,end;
  if(!hasEnd) { if(aSuffix && (+m[1]<1||+m[1]>12))return null; start=hourValue(m[1],aSuffix); end=start+1; }
  else if(aSuffix&&bSuffix) { start=hourValue(m[1],aSuffix); end=hourValue(m[4],bSuffix); if(end===0)end=24; }
  else if(bSuffix) {
    end=hourValue(m[4],bSuffix);
    if(end===0)end=24;
    const h=+m[1]; if(h<1||h>12)return null;
    start=hourValue(h,bSuffix);
    if(start>=end) start=hourValue(h,bSuffix==='am'?'pm':'am');
  } else if(aSuffix) {
    start=hourValue(m[1],aSuffix); end=hourValue(m[4],aSuffix); if(end===0)end=24;
  } else { start=+m[1]; end=hasEnd?+m[4]:start+1; }
  if(start===null||end===null||start<0||start>=24||end<=start||end>24||end-start>3) return null;
  return Array.from({length:end-start},(_,i)=>start+i);
}
const norm=s=>String(s??'').toLowerCase().replace(/[\s._-]/g,'');
export function parsePitch(venueText,courtText) {
  const v=norm(venueText), c=norm(courtText);
  if(['vn','vijaynagar'].includes(v)) {
    if(['box1','b1','c1','cricket1','cricketbox1'].includes(c))return 'VN-C1';
    if(['box2','b2','c2','cricket2','cricketbox2'].includes(c))return 'VN-C2';
  }
  if(v==='rau') {
    if(['cricket','box','c1','cricketbox','boxcricket'].includes(c))return 'RAU-C1';
    if(['football','fb','futsal','5s','5aside','f1'].includes(c))return 'RAU-F1';
  }
  if(['pl','palasia'].includes(v)&&['','rooftop','terrace','football','f1','fb'].includes(c))return 'PL-F1';
  return null;
}
export function isCancelled(notes) {
  const s=String(notes??'').toLowerCase();
  return /\bcancel\w*\b|\bcxl\b|\bshifted\s+to\b/.test(s);
}
export function parseRecurrence(notes) {
  const s=String(notes??'').trim();
  if(!/\b(every|weekly)\b/i.test(s))return null;
  const m=/\b(?:every|weekly)\s+(.+?)\s+\btill\b\s+(.+)$/i.exec(s);
  if(!m)return 'BAD';
  const aliases=[['sun','Sun'],['mon','Mon'],['tue','Tue'],['wed','Wed'],['thu','Thu'],['fri','Fri'],['sat','Sat']];
  const tokens=m[1].toLowerCase().split(/[\s,&/]+|(?:\band\b)/).filter(Boolean);
  const days=[];
  for(const t of tokens){ const hit=aliases.find(([a])=>t.startsWith(a)&&t.length>=3); if(!hit)return 'BAD'; if(!days.includes(hit[1]))days.push(hit[1]); }
  const until=parseDate(m[2].trim());
  return days.length&&until?{days,until}:'BAD';
}
export function parsePaid(text) {
  const s=String(text??'').trim().toLowerCase();
  if(/^(y|yes|paid|full|done)\b/.test(s))return {kind:'full',paise:0};
  const m=/(?:adv(?:ance)?\s*(?:rs\.?\s*)?₹?\s*([\d,]+)|₹\s*([\d,]+)\s*adv(?:ance)?)/i.exec(s);
  if(m){const n=Number((m[1]||m[2]).replace(/,/g,''));return Number.isSafeInteger(n)&&n>0?{kind:'advance',paise:n*100}:{kind:'none',paise:0};}
  return {kind:'none',paise:0};
}
export { normalisePhone };

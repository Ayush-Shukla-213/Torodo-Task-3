
import { parseCsv } from '../csv.js';
import { weekdayOf } from '../ist.js';
import { priceFor } from '../tariff.js';
import { getPitch, makeSlotId, openHoursOf } from '../venues.js';
import { isCancelled, normalisePhone, parseDate, parsePaid, parsePitch, parseRecurrence, parseTimeRange } from './parse.js';

export const GO_LIVE = '2026-12-15';
export const OUTCOMES = ['IMPORTED','DUPLICATE','CONFLICT_ONLINE','CONFLICT_REGISTER','PAST','CLOSED','CANCELLED','BAD_DATE','BAD_TIME','UNKNOWN_PITCH','NEEDS_PHONE'];
export function refFor(rowNo, slotId) {
  const m=/^(.+)-(\d{4})-(\d{2})-(\d{2})-(\d{2})$/.exec(slotId);
  return `RG-${String(rowNo).padStart(4,'0')}-${m[2]}${m[3]}${m[4]}-${m[5]}`;
}
export function addDays(date,n){const d=new Date(`${date}T00:00:00Z`);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function datesFor(start, recurrence) {
  if(!recurrence)return [start];
  const out=[]; for(let d=start;d<=recurrence.until;d=addDays(d,1)) if(recurrence.days.includes(weekdayOf(d)))out.push(d);
  return out;
}
export function importRegister(db,csvText) {
  const rows=parseCsv(csvText).map((r,i)=>({...r,_rowNo:Number(r.row_no)||i+1}));
  rows.sort((a,b)=>String(a.entered_at??'').localeCompare(String(b.entered_at??''))||a._rowNo-b._rowNo);
  const report=[];
  db.exec('BEGIN IMMEDIATE');
  try {
    const live=db.prepare("SELECT * FROM bookings WHERE status='booked'").all();
    const slots=new Map(live.map(b=>[b.slot_id,b]));
    const insert=db.prepare(`INSERT INTO bookings
      (ref,slot_id,pitch_id,date,hour,customer_name,phone,amount_paise,paid_paise,source,register_row,status,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,'register',?,'booked',?)`);
    for(const row of rows) {
      const rowNo=row._rowNo, date=parseDate(row.date), recurrence=parseRecurrence(row.notes);
      let outcome=null;
      if(isCancelled(row.notes)) outcome='CANCELLED';
      else if(!date||recurrence==='BAD') outcome='BAD_DATE';
      const hours=outcome?null:parseTimeRange(row.time);
      if(!outcome&&!hours)outcome='BAD_TIME';
      const pitchId=outcome?null:parsePitch(row.venue,row.court);
      if(!outcome&&!pitchId)outcome='UNKNOWN_PITCH';
      const phone=outcome?null:normalisePhone(String(row.phone??''));
      if(!outcome&&!phone)outcome='NEEDS_PHONE';
      if(outcome){report.push({rowNo,slotId:'',outcome,bookingRef:'',note:''});continue;}
      const dates=datesFor(date,recurrence);
      if(!dates.length){report.push({rowNo,slotId:'',outcome:'BAD_DATE',bookingRef:'',note:'Repeat gives no dates.'});continue;}
      const pitch=getPitch(pitchId), paid=parsePaid(row.paid);
      let advance=recurrence?0:paid.paise;
      const slotsForRow=[];
      for(const d of dates)for(const hour of hours)slotsForRow.push({date:d,hour,slotId:makeSlotId(pitchId,d,hour)});
      for(const item of slotsForRow) {
        const {date:d,hour,slotId}=item;
        if(d<GO_LIVE){report.push({rowNo,slotId,outcome:'PAST',bookingRef:'',note:''});continue;}
        if(!openHoursOf(pitch.venue,d).includes(hour)){report.push({rowNo,slotId,outcome:'CLOSED',bookingRef:'',note:''});continue;}
        const ref=refFor(rowNo,slotId), existing=slots.get(slotId);
        if(existing) {
          if(existing.ref===ref) report.push({rowNo,slotId,outcome:'IMPORTED',bookingRef:ref,note:''});
          else if(existing.phone===phone) report.push({rowNo,slotId,outcome:'DUPLICATE',bookingRef:existing.ref,note:''});
          else if(existing.source==='online') report.push({rowNo,slotId,outcome:'CONFLICT_ONLINE',bookingRef:existing.ref,note:'Call the customer.'});
          else report.push({rowNo,slotId,outcome:'CONFLICT_REGISTER',bookingRef:existing.ref,note:'Call the customer.'});
          continue;
        }
        const amount=priceFor(pitchId,d,hour);
        let paidPaise=recurrence?0:paid.kind==='full'?amount:Math.min(amount,advance);
        if(!recurrence&&paid.kind==='advance')advance-=paidPaise;
        const result=insert.run(ref,slotId,pitchId,d,hour,String(row.customer??'').trim()||'(no name)',phone,amount,paidPaise,rowNo,Date.parse(`${String(row.entered_at ?? '').replace(' ', 'T')}+05:30`)||0);
        const booking={id:Number(result.lastInsertRowid),ref,slot_id:slotId,pitch_id:pitchId,date:d,hour,phone,source:'register'};
        slots.set(slotId,booking);
        report.push({rowNo,slotId,outcome:'IMPORTED',bookingRef:ref,note:''});
      }
    }
    db.exec('COMMIT');
  } catch(err) { db.exec('ROLLBACK'); throw err; }
  return report.sort((a,b)=>a.rowNo-b.rowNo||a.slotId.localeCompare(b.slotId));
}

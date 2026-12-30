
import { ApiError } from './http.js';
import { istMs, istParts, isValidDate, weekdayOf } from './ist.js';
import { getVenue, openHoursOf } from './venues.js';

const bad=()=>new ApiError(400,'INVALID_INPUT','Please provide valid input.');
function findBooking(db,id){const b=db.prepare('SELECT * FROM bookings WHERE id=?').get(Number(id));if(!b)throw new ApiError(404,'NO_SUCH_BOOKING','This booking could not be found.');if(b.status==='cancelled')throw new ApiError(409,'CANCELLED','This booking has been cancelled.');return b;}
export function bookingView(row) {
  return {id:row.id,ref:row.ref,slotId:row.slot_id,start:`${String(row.hour).padStart(2,'0')}:00`,name:row.customer_name,
    phoneLast4:row.phone.slice(-4),source:row.source,amountPaise:row.amount_paise,paidPaise:row.paid_paise,
    duePaise:row.amount_paise-row.paid_paise,checkin:row.checkin??null};
}
export function daySheet(db,venueId,date) {
  const venue=getVenue(venueId); if(!venue)throw new ApiError(404,'NO_SUCH_VENUE','That venue does not exist.');
  if(!isValidDate(date))throw bad();
  const weekday=weekdayOf(date), hours=openHoursOf(venue,date), pitches=venue.pitches;
  const bookings=db.prepare("SELECT * FROM bookings WHERE date=? AND status='booked'").all(date);
  const bySlot=new Map(bookings.map(b=>[b.slot_id,b]));
  const rows=hours.map(h=>({start:`${String(h).padStart(2,'0')}:00`,end:h===23?'24:00':`${String(h+1).padStart(2,'0')}:00`,
    cells:pitches.map(p=>{const b=bySlot.get(`${p.id}-${date}-${String(h).padStart(2,'0')}`);return b?bookingView(b):null;})}));
  const views=bookings.filter(b=>pitches.some(p=>p.id===b.pitch_id)&&hours.includes(b.hour));
  const totals={bookings:views.length,arrived:views.filter(b=>b.checkin==='arrived').length,noShow:views.filter(b=>b.checkin==='no_show').length,
    amountPaise:views.reduce((s,b)=>s+b.amount_paise,0),paidPaise:views.reduce((s,b)=>s+b.paid_paise,0),
    duePaise:views.reduce((s,b)=>s+b.amount_paise-b.paid_paise,0)};
  return {venue:{id:venue.id,name:venue.name},date,weekday,closed:hours.length===0,pitches:pitches.map(p=>({id:p.id,label:p.label})),rows,totals};
}
export function setCheckin(db,id,body,now) {
  if(!body||!['arrived','no_show',null].includes(body.status))throw bad();
  const b=findBooking(db,id), today=istParts(now).date;
  if(today>b.date)throw new ApiError(422,'DAY_CLOSED','This booking day is already over.');
  if(body.status==='arrived'&&now<istMs(b.date,b.hour)-30*60*1000)throw new ApiError(422,'TOO_EARLY','Arrival can be marked from 30 minutes before the slot.');
  if(body.status==='no_show'&&now<istMs(b.date,b.hour)+15*60*1000)throw new ApiError(422,'TOO_EARLY','No-show can be marked from 15 minutes after the slot starts.');
  db.prepare('UPDATE bookings SET checkin=?,checkin_at=? WHERE id=?').run(body.status,body.status===null?null:now,Number(id));
  return bookingView(db.prepare('SELECT * FROM bookings WHERE id=?').get(Number(id)));
}
export function addPayment(db,id,body,now) {
  if(!body||!Number.isSafeInteger(body.amountPaise)||body.amountPaise<=0||!['cash','upi'].includes(body.method))throw bad();
  const b=findBooking(db,id);
  if(b.paid_paise+body.amountPaise>b.amount_paise)throw new ApiError(422,'OVERPAY','Payment is more than the amount still due.');
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('INSERT INTO desk_payments (booking_id,amount_paise,method,created_at) VALUES (?,?,?,?)').run(Number(id),body.amountPaise,body.method,now);
    db.prepare('UPDATE bookings SET paid_paise=paid_paise+? WHERE id=?').run(body.amountPaise,Number(id));
    db.exec('COMMIT');
  } catch(e){db.exec('ROLLBACK');throw e;}
  return bookingView(db.prepare('SELECT * FROM bookings WHERE id=?').get(Number(id)));
}

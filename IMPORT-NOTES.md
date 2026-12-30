# Import notes

## 1. Result: full register export

```text
Khelbaadi register import
register rows 537
report lines 717
IMPORTED 541
DUPLICATE 17
CONFLICT_ONLINE 12
CONFLICT_REGISTER 20
PAST 73
CLOSED 11
CANCELLED 17
BAD_DATE 6
BAD_TIME 7
UNKNOWN_PITCH 5
NEEDS_PHONE 8
imported value ₹6,80,300
paid before import ₹2,32,200
```

511 source rows are readable under the rules (including 17 readable rows marked cancelled). 26 rows need desk correction. Since one source row can cover several hours or recurring dates, the 541 imported count is a count of booking slots, not source rows.

## 2. Rows the desks must fix in the sheet

See `output/unread-rows.csv` for all 26 full-register rows, their original values and a reason.

| Outcome | Count |
| --- | ---: |
| BAD_DATE | 6 |
| BAD_TIME | 7 |
| UNKNOWN_PITCH | 5 |
| NEEDS_PHONE | 8 |

## 3. Customers to call

See `output/import-report.csv` for each conflicting slot and the booking reference that keeps it. There are 12 `CONFLICT_ONLINE` and 20 `CONFLICT_REGISTER` slot outcomes.

## 4. Three decisions

1. **Day-first dates:** numeric dates are interpreted day-first. Unsupported or ambiguous formats are rejected rather than guessed.
2. **Recurring bookings:** a row mentioning `every` or `weekly` must include readable weekdays and a valid `till` date. A malformed recurrence is reported as `BAD_DATE`.
3. **Slot conflicts:** website bookings always keep their slots. The importer reports the website booking reference and does not overwrite it. A booking with the same phone is reported as `DUPLICATE`.

## 5. One question for the owner

If a register row contains a valid booking but an advance is larger than the total price of all successfully imported slots, should the excess be refunded, carried forward as customer credit, or left for manual desk reconciliation? The current specification says to ignore any amount left over.

## 6. Teaching sample

The separate 42-row `data/register-sample.csv` has 28 readable rows (including two cancelled rows) and 12 unreadable rows. See `output/register-sample-unread-rows.csv` and `output/register-sample-report.csv`.

# Task 3: Data Import and Front-Desk Day Sheet

A full-stack booking register importer and front-desk dashboard for the fictional Khelbaadi Turfs. Built for Torodo Full Stack Development Task 3 using Node.js 22 and the built-in SQLite module. No third-party npm packages are required.

## What is included

- Reads the 42-row handwritten-style CSV register.
- Normalises supported date formats, times, venue/court names and Indian mobile numbers.
- Detects cancellations and weekly recurring bookings.
- Reports unreadable rows with a clear reason in `output/unread-rows.csv`.
- Checks existing website/register bookings before importing, so a slot is not double-booked.
- Prices each imported slot using the supplied winter tariff.
- Stores bookings in SQLite in a transaction; rerunning the same import does not create duplicate records.
- Provides a front-desk day sheet with totals, arrival/no-show/undo actions, cash/UPI payments and print layout.

## Requirements

- Node.js **22.13 or newer** (Node 22.16 was used to test this project).
- npm (included with Node.js).

## Run the project

Open a terminal in the `starter` folder:

```bash
cd starter
```

Import the sample register into a fresh SQLite database:

```bash
npm run import -- data/register-sample.csv --fresh
```

Run the import again to verify that no duplicate rows are added:

```bash
npm run import -- data/register-sample.csv
```

Start the front-desk application:

```bash
npm start
```

Open **http://localhost:3000/desk.html** in your browser. Select a venue and date and press **Show day sheet**. To try the supplied Saturday demo data, run `npm run demo` instead of `npm start` and choose 19 December 2026.

## Test

Run all automated tests:

```bash
npm test
```

The completed implementation passes all 26 supplied automated tests.

## Import results

The repository contains both the 42-row teaching sample and the full 537-row register export. The full import is the one run by the included GitHub Actions workflow.

### Full register (`data/register-export.csv`)

- 537 source rows were read.
- 511 rows were readable under the documented row-level rules, including 17 readable cancellations.
- 26 rows could not be read safely and are listed with reasons in `output/unread-rows.csv`.
- 541 booking slots were imported. A source row may expand into multiple slots.
- The generated report has 717 outcome lines.

| Outcome | Count |
|---|---:|
| IMPORTED | 541 |
| DUPLICATE | 17 |
| CONFLICT_ONLINE | 12 |
| CONFLICT_REGISTER | 20 |
| PAST | 73 |
| CLOSED | 11 |
| CANCELLED | 17 |
| BAD_DATE | 6 |
| BAD_TIME | 7 |
| UNKNOWN_PITCH | 5 |
| NEEDS_PHONE | 8 |

Generated files: `output/import-report.csv` and `output/import-summary.txt`.

### Teaching sample (`data/register-sample.csv`)

The 42-row sample has 28 readable rows, including two readable cancellations, and 12 unreadable rows. The 12 rows needing correction are listed in `output/register-sample-unread-rows.csv`. The sample produces 30 imported booking slots and 59 report lines. Its generated report and summary are `output/register-sample-report.csv` and `output/register-sample-summary.txt`.

## Project structure

```text
starter/
├── data/                 # CSV, venue, tariff and website booking data
├── db/migrations/        # SQLite schema
├── docs/                 # Import and front-desk rules
├── output/               # Generated import report, summary and unread rows
├── public/               # Front-desk HTML, CSS and JavaScript
├── src/                  # Importer, parser, database, API and desk logic
├── test/                 # Automated tests
├── tools/                # CSV import command
├── server.js
└── package.json
```

## Important data-handling decisions

1. Dates are interpreted day-first. Unsupported or ambiguous formats are rejected rather than guessed.
2. A repeat booking is expanded only when its weekdays and `till` date can be read; recurring bookings are imported with zero per-slot paid amount.
3. A website booking wins a slot conflict. A matching phone number is reported as a duplicate rather than creating a second booking.
4. A register row with an invalid phone, date, time or pitch is reported for desk correction and is not inserted.
5. The day sheet exposes only the last four digits of a customer's phone number because the printed sheet may be left at the venue gate.

## Screenshot

See `docs/day-sheet-screenshot.png` for a day-sheet preview.

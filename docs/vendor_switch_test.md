# Vendor saving: test before opening real bookings

Real bookings are open for vendor saving (`REAL_WRITES.vendors: true`). Step 6 below describes the closed state; with vendors open, a real booking shows the REAL chip and needs the extra tick. Never test on a booking with a live school page.

1. Write down Total Package Price for every real booking. Result: ____
2. Open a ZZZ booking, switch to Live, open Vendors and rates. Expected: TEST chip by the name. Pass / Fail
3. Change the boat snorkel vendor from Ocean First (per boat) to Silent World (per person). Expected: the confirmation lists the Ocean First boat, gear and capacity records as removed. Pass / Fail
4. Save with a reason. Expected: Airtable's total matches the preview and a Communications Log row appears. Pass / Fail
5. Check Pricing Rates in Airtable. Gratuity is NOT swapped by this picker: change the boat gratuity record by hand if needed. Pass / Fail
6. Open a real booking. Expected: REAL chip, and Review change is disabled with "Only ZZZ test records". Pass / Fail
7. Compare the real bookings' totals with step 1. Expected: no changes. Pass / Fail

To open real bookings for vendors only, set in `js/config.js`:
`REAL_WRITES: { edit: false, vendors: true, contract: false },`
To close again, set `vendors` back to `false`.

# Admin guide (short)

* **Login:** `/admin`. "Keep me signed in" = 14 days on that device; otherwise the session ends after 60 minutes. *Logout* ends the session on the server.
* **Forgot password:** "Forgot password?" on the login page → username + the `ADMIN_RECOVERY_KEY` stored on the server → new password.
* **Add produced stock:** Slab/Girder Management → *Add*. **Remove:** *Remove* (reason required, confirmation shown). Only *available* stock can be removed.
* **Customer orders:** appear in *Orders* with a gold dot (new). Open an order → *Confirm order* (reserves stock) → *In Production* → *Ready for Delivery* → *Delivered* (deducts stock). *Cancel* releases reserved stock.
* **Phone/walk-in orders:** Orders → *New order*.
* **Prices:** Inventory Balance → *Price & alerts* per size (or override on one order). No price = no total, no payment against that order.
* **Payments:** Financial Management → *Record payment* (a receipt PDF opens). Partial payments are allowed. A mistake → *Void* (kept in history).
* **Reports:** pick a report, choose the date / month / financial year, export PDF / Excel / CSV. *Full data export* downloads everything.
* **Stock colours:** green healthy · amber low · red critical, based on the **available** balance and the thresholds you set.

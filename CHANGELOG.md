# Changelog

## 0.2.0 – QA fixes

Security
- OTP brute force closed: failed attempts are counted per phone and survive a new OTP request. 5 wrong codes lock the phone for 15 minutes.
- OTP requests are limited (3 per phone per 10 minutes, 20 per IP per 10 minutes). Provider registration is limited per IP.
- Production refuses to start without a strong `TOKEN_SECRET` (32+ characters) and `ADMIN_PHONE`.
- The event stream no longer takes the login token in the URL. It uses a short-lived, single-use ticket.

Real-time behaviour
- Live updates refresh only the list or slot grid. The screen is no longer re-rendered, so the chosen date and open booking form are kept.
- Event stream reconnects automatically with a new ticket.

Doctor
- Schedule screen loads and shows the saved working days, hours and slot length.
- Cancelling is blocked once the appointment time has passed.
- Missed appointments (30 minutes after start, still "confirmed") are marked as no-show automatically.

Hospital
- The reception list endpoint `GET /api/hospital/appointments` was missing and is now added.

Lab
- Released orders move to a separate "Completed" section; the active queue shows only open work.

Admin
- Audit log shows the person's name, not only the ID.

Cleanup
- Removed an unused "leave/breaks" endpoint that returned 501.
- Tests: 6 end-to-end API tests (booking, double-booking, consultation, lab, pharmacy, access control, OTP lockout, rate limits, ticket stream, audit).

## 0.1.0
- First MVP.

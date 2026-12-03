# V CARE – Healthcare Website (MVP)

Bilingual (English / தமிழ்) web platform connecting patients with verified doctors, hospitals,
laboratories and pharmacies. Built with Node.js + Express, a plain JavaScript single-page frontend,
and Server-Sent Events for real-time updates.

> **Status: MVP for development and pilot testing only.** Do not use with real patient data until the
> production checklist below is completed and reviewed by legal, privacy and security specialists.

## Quick start

```bash
npm install
npm start                # http://localhost:4000
npm test                 # end-to-end API test (booking, double-booking, consultation, lab, pharmacy, access control)
```

Development mode returns the OTP in the API response so you can log in without an SMS provider.
Default admin login: mobile `9000000000` (set `ADMIN_PHONE` to change), then the OTP shown on the login screen.

## Portals and what they do

| Role | Can do |
|---|---|
| Patient | Find verified doctors, see free slots, book / cancel, view own visits, prescriptions and lab reports, order medicines, read notifications |
| Doctor (verified) | Set working days and hours, see today's list, start consultation, save notes, write prescriptions, order lab tests, complete visit, mark no-show |
| Hospital (verified) | Check in patients with a confirmed appointment in its city; mark no-show |
| Laboratory (verified) | Publish its test list; work the queue: processing → release a report (result required) |
| Pharmacy (verified) | Publish medicine list (Rx flag); accept / prepare / ready / complete orders |
| Super Admin | Approve or reject provider registrations (reason required), view audit log and overview |

## Key rules built in

- Unverified providers never appear in public lists and cannot use provider features.
- A slot can be booked only once (checked and written inside one synchronous handler; see limits below).
- Failed OTP attempts lock a phone for 15 minutes, even if a new OTP is requested.
- Cancelling is not allowed after the appointment time; missed appointments are marked no-show automatically.
- Doctors can open a patient's history only if they have an appointment with that patient, and every view is audited.
- Prescription-only medicines cannot be ordered without a valid prescription belonging to the patient.
- Lab results are never sent in notifications; the patient is told "report available" and logs in to see it.
- Admins cannot decide on their own provider request.
- Every important action is written to the audit log.
- Status changes follow a fixed transition table (for example, a consultation cannot complete before it starts).

## Project structure

```
server.js              API, auth, rules, SSE, audit (single file for the MVP)
public/index.html      app shell
public/app.js          all portal screens, EN/TA language switch
public/style.css       styles (responsive)
test/smoke.test.js     end-to-end API test
data/                  JSON database file is created here at runtime (git-ignored)
Dockerfile             container image for deployment
.env.example           environment variables
```

## Configuration

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | HTTP port | `4000` |
| `NODE_ENV` | `production` hides OTP from API responses | development |
| `TOKEN_SECRET` | signs login tokens – **required in production (32+ characters)** | dev value |
| `ADMIN_PHONE` | first admin account phone – **required in production** | `9000000000` |
| `DB_FILE` | JSON store location | `data/db.json` |

See `CHANGELOG.md` for the list of fixes in 0.2.0.

## Known limits of this MVP (must fix before real use)

1. **Storage:** a JSON file is not safe for many users or for backups. Move to PostgreSQL with a `UNIQUE(doctor_id, date, time)` constraint and transactions.
2. **OTP:** no SMS provider is connected. Connect a licensed SMS provider and remove the development OTP path.
3. **Encryption:** medical text is stored as plain text. Use field-level encryption with keys from a KMS.
4. **Passwords/2FA:** staff are OTP-only. Add an authenticator-app second factor for doctors, staff and admins.
5. **Payments:** not included. Add a licensed gateway with server-side webhook verification.
6. **Hospital ↔ doctor link:** the MVP uses city matching. Add an explicit hospital–doctor link and department model.
7. **Leave / breaks, admissions, billing, video consultation:** planned for later phases (the leave endpoint returns "not implemented").
8. **Time zones:** times are handled in server local time. Store in UTC and display in the user's time zone.
9. **Rate limiting** is in-memory per process (use Redis or a gateway when running several instances). **CSRF, security headers (helmet), central logging** still need adding before launch.
10. **Accessibility and Tamil translations:** review by a Tamil reviewer and an accessibility audit are required.

## Production checklist

- [ ] Legal and privacy review for each launch country (health data rules, consent, retention)
- [ ] PostgreSQL + backups + tested restore
- [ ] SMS OTP provider, email provider
- [ ] Secrets in a secret manager; strong `TOKEN_SECRET`; HTTPS only
- [ ] Rate limits on login and booking; helmet; CSRF protection for cookie sessions
- [ ] Field-level encryption for clinical text
- [ ] Staff 2FA
- [ ] Penetration test and load test (many users booking the same doctor)
- [ ] Monitoring, error tracking, uptime alerts
- [ ] Pilot with a few real providers and patients; collect feedback before scaling

## Deploy with Docker

```bash
docker build -t vcare .
docker run -p 4000:4000 -e TOKEN_SECRET=change-me-long-random -v $(pwd)/data:/app/data vcare
```

# Quiz Platform — Phases 1 to 5

Node.js + Express + Prisma (MySQL) API and React (Vite) web app.
Roles: **Admin**, **Teacher**, **Student**. Single institution. No self-registration (admin creates accounts).
Login by **email, phone or user ID** + password. Optional **OTP** login via `OTP_ENABLED`.

## Run with Docker (recommended)
```bash
cp .env.example .env     # edit passwords, JWT_SECRET, seed admin
docker volume create quiz-management_mysqldata
docker volume create quiz-management_uploads
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```
Open http://localhost:8080 and log in with the seed admin from `.env`
(default `admin@example.com` / `ChangeMe@123`; you must change it on first login).

Database and uploaded files are stored in the external Docker volumes `quiz-management_mysqldata` and `quiz-management_uploads`. These volume names are fixed and will not change with the project folder name. The initial `docker volume create` commands are safe to rerun: Docker keeps an existing volume and its data. `docker compose down` and `docker compose down --volumes` do not remove external volumes. Do not manually remove these volumes with `docker volume rm` or `docker volume prune`; doing so permanently deletes the associated data. Back up `./backups` separately and keep copies of database backups somewhere outside this computer.

The web container serves HTTP on `WEB_PORT` (default `3000`) and HTTPS on `HTTPS_PORT` (default `3443`). On first startup it creates a local certificate authority and a server certificate for `localhost` and `LOCAL_HTTPS_IP` (default `192.168.137.1`), saved under `frontend/certs/`. Set `LOCAL_HTTPS_IP` in `.env` to the PC's current shared-Wi-Fi IPv4 address before startup if it differs from that default; changing the IP regenerates the server certificate. Restart with `docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build web` after changing the certificate IP.

On the phone, open `https://192.168.137.1:3443` (replace the address if needed). To let the browser use the microphone, install and trust `frontend/certs/ca.crt` on the phone as a CA certificate, then reopen the HTTPS page and allow microphone access. Transfer the CA certificate to the phone privately (for example, over USB); do not install certificates from an untrusted source. Keep `frontend/certs/ca.key` private and never share it. The HTTP site remains available at `http://192.168.137.1:3000`, but microphone access requires HTTPS. The certificate is local/self-signed and intended for trusted devices on your private network, not public internet deployment.

### Install as an app (PWA)
Open the site in a supported browser and choose **Install app** when the install button appears, or use the browser's install option. On phones, use the browser's **Add to Home Screen** option if no install button appears. Installation requires HTTPS, except for `localhost`.

The app shell and static assets are available offline after the first visit. Sign-in, quizzes, and other data require a network connection; private API responses are never cached by the service worker.

Toggle OTP: set `OTP_ENABLED=true|false` in `.env`, then run `docker compose -f docker-compose.yml -f docker-compose.build.yml up -d api`. No frontend rebuild.
With `OTP_PROVIDER=console`, codes are printed in `docker compose -f docker-compose.yml -f docker-compose.build.yml logs api`.

Password reset by email is enabled when `SMTP_HOST` and `SMTP_FROM` are configured in `.env`. Configure the SMTP credentials (`SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`) for your mail provider, then rebuild/restart the API. Reset codes expire after 15 minutes by default and are limited to 5 verification attempts; override with `PASSWORD_RESET_EXPIRY_MINUTES` and `PASSWORD_RESET_MAX_ATTEMPTS`.

### Vocabulary and pronunciation practice

The API seed reads `backend/prisma/data/vocabulary.json` and creates a vocabulary quiz for each existing class. Class quizzes use the class owner's question bank and are published and assigned to that class. If there are no classes yet, the seed creates a draft quiz owned by the admin; create a class and rerun `npm run seed` (or restart the API container) to create its assigned quiz. The JSON includes the words extracted from `Random Word Reader.html` and starter definitions; add definitions to its `entries` array to include more words. Re-running the seed refreshes these seeded vocabulary questions.

Set `VOCABULARY_VOICE_MODE` in `.env` to `off`, `playback`, `check`, or `both` (`both` by default), then restart the API. Playback speaks the word using the browser's built-in text-to-speech. Checking uses the browser's speech recognition and reports whether it recognized the expected word; it is not an expert pronunciation score. Browser and language support varies, microphone permission and a secure context may be required. For mobile devices connecting over the local network, serve the site over HTTPS: an HTTP address such as `http://192.168.137.1` is not a secure context. `localhost` is considered secure only when accessed on the same device. Speech recognition may send audio to the browser provider. Meaning questions remain usable when voice features are disabled or unavailable.

### Adding shared React pages

Add a `.jsx` file directly inside `frontend/src/share-page/` and export a default React component. Vite discovers these pages when the frontend is built. The filename becomes the page ID (for example, `ReadingGame.jsx` becomes `reading-game`); optional `pageTitle` and `pageDescription` named exports control its display name and description. The sample is `frontend/src/share-page/SamplePage.jsx`. After rebuilding/restarting the frontend, an admin can assign each discovered page to classes or individual students in **Shared pages**. Assigned pages appear in those students' navigation. Class assignments include current and future class members. Page component code is included in the frontend bundle, so assignments control in-app visibility rather than protect bundled code or page data from direct access.

## Run directly (no Docker)
Requires Node 20+ and MySQL 8.
```bash
cd backend
cp ../.env.example .env   # set DATABASE_URL=mysql://user:pass@localhost:3306/quizdb
npm install
npx prisma db push
npm run seed
npm run dev               # API on :4000

cd ../frontend
npm install
npm run dev               # web on :5173 (proxies /api to :4000)
```
Note: when running directly, add `DATABASE_URL=...` to `backend/.env` (Docker builds it automatically).

### Development and production mode

Set `NODE_ENV=development` or `NODE_ENV=production` in the API environment file (`.env` for Docker Compose, or `backend/.env` when running the API directly). The production override file `docker-compose.build.yml` sets `NODE_ENV=production` for the API, overriding the value in `.env`. Use it for Docker builds/deployments; it enables the production configuration checks, including the strong `JWT_SECRET` requirement.

The frontend mode follows its command: `npm run dev` starts Vite in development mode, while `npm run build` creates the production site. The Docker web image always serves that production build; changing the API's `NODE_ENV` does not switch the frontend container into Vite development mode.

## Phase 1 includes
- Roles and permissions: admin manages users; teacher sees students; student sees own profile
- Unique email, phone and user ID per user; phone mandatory
- Admin user management: search by name/email/phone/ID and filter by class, role, and account status; create users individually or from a spreadsheet, edit details, activate/deactivate, and delete one or multiple accounts. Deleting users removes their attempts, assignments, owned classes/questions/quizzes, and attempts/results for owned quizzes; referenced images are retained under the deleting admin, and audit logs remain.
- Login and password-reset forms include accessible show/hide password controls
- Forced password change on first login; admin password reset (temp password shown once)
- Password login + env-switchable OTP login (console provider; SMS/email providers plug in at `backend/src/services/otp.js`)
- Rate-limited login, hashed passwords and OTPs, generic errors (no account enumeration), audit log for user changes
- Website settings: admins can configure the site name, footer text, logo, light/dark theme, select coordinated professional color presets, customize separate full palettes, and reset theme colors to defaults

### Bulk student upload

Download the Excel template from **Users → Bulk create students**. It contains `name`, `email`, `phone`, `rollNo`, and optional `password` columns. Leave a password blank to have one generated automatically. The phone, roll-number, and password columns are formatted as text. Replace the example row before uploading. Passwords entered in the workbook are not returned after import; keep the file secure and delete it when it is no longer needed. If the upload has no `mustChangePassword` column, the admin is asked whether students must change their password at first login. CSV uploads are also supported; existing files using the older `userCode` header continue to work. Uploads require a class, accept up to 500 students, and reject the entire file if any row is invalid.

## Phase 2 includes
- **Question bank** (Admin and Teacher; teachers see only their own, admins see all): create, edit, delete, copy, search and filter by type, category and difficulty
- **4 question types:** multiple choice, multiple select (optional partial marks), true/false, text input (several accepted answers, case sensitivity, exact or contains)
- **Images** on questions and on each option: upload (JPG/PNG/GIF/WebP, max 5 MB, checked by file header) or paste a URL; alt text for question images
- **CSV import:** template download (per type and mixed), preview of the first 5 rows, line-by-line errors, optional images ZIP, `create` or `upsert` by `question_id`, all-or-nothing commit (rollback on any error), import history
- **CSV export** of your question bank (re-importable with `upsert` for bulk edits)
- Tests for validation and CSV logic: `cd backend && npm install && npm test`

Not yet in Phase 2: rich text/LaTeX, automatic image resizing and thumbnails, malware scanning, cloud storage (images are stored in `UPLOAD_DIR`).
In CSV: text-input accepted answers are separated by `|` (or commas if there is no `|`); correct options are written `option_1,option_3`.

## Phase 3 includes
- **Classes / batches:** teachers and admins group students; teachers see only their own classes
- **Quiz builder:** settings (pass %, time limit, attempts, open/close window, question order, one-at-a-time, progress bar, allow going back), pick and order questions from your bank, or randomly add 1–50 questions per selected category with an optional difficulty filter, assign to classes and/or individual students, publish / unpublish, clone, delete (blocked once attempts exist)
- **Taking a quiz (students):** start, resume after refresh or re-login, question palette, flag for review, autosave, countdown timer
- **Integrity:** the deadline is kept on the server; attempts are auto-submitted when time runs out (also if the browser is closed; a sweep runs every 30 s). During an attempt the API never sends correct answers or explanations. Each attempt keeps its own frozen copy of the questions, so later edits to the question bank never change a grade
- **Auto-grading:** multiple choice, multiple select (all-or-nothing or partial marks), true/false, text input
- **Result release (default: manual):** per quiz = manual / immediately / scheduled / never. Staff can release or hide all attempts or single attempts. Students see "Submitted, awaiting release" until released, then score, pass/fail and a review (correct answers and explanations follow the quiz settings). Student and staff attempt lists can be filtered by quiz and result; answer reviews open as a separate screen, with question filters and submitted/correct answers shown according to the answer-history access and quiz settings.
- Safety rules: a question used in a quiz cannot be deleted; a quiz's questions are locked once someone has attempted it
- Tests: `cd backend && npm install && npm test` (16 tests: grading, no answer leaks, release rules, deadline, CSV)

Not in the app: per-question time limits during a quiz, immediate right/wrong feedback while answering, staff preview of the student view.

## Phase 4 includes
- **Reports (Admin and Teacher):** overview; **by quiz** (average, median, highest, lowest, pass rate, completion, average time, score distribution, category and difficulty performance, student table, per-question analysis with hardest questions first, option counts and most common wrong answers); **by student** (trend, strengths and weaknesses, category and difficulty, attempts); **by class** (students x quizzes grid with best attempt, quiz statistics); **by teacher** (admin only)
- **Which attempt counts:** best, latest, first or all attempts per student (quiz report)
- **Export:** CSV, Excel (.xlsx, one sheet per section) and PDF for the quiz, student and class reports
- **Student "My results":** score trend, category and difficulty strengths and weaknesses, attempt list. Only attempts the teacher/admin has released are used; hidden attempts never appear
- Teachers only see data for their own quizzes; admins see everything. Reports include all submitted attempts, whether or not results were released to students
- Spreadsheet safety: text starting with = + - @ is neutralised in CSV/Excel exports
- Limit: the PDF uses a built-in Latin font, so Hindi and other scripts show as "?" in PDF. Use Excel or CSV for those
- Tests: 37 in total (`cd backend && npm install && npm test`)

## Phase 5 includes
- **Essay questions with manual grading:** students type a long answer; a teacher or admin marks it in the **Grading** tab (score up to the question's points, optional feedback, can be changed later). The attempt total, pass/fail and reports wait until every essay is marked, and students see "awaiting grading" until then. Blank essays score 0 automatically
- **Real OTP delivery:** email through SMTP; SMS through Twilio, MSG91 or any HTTP gateway (settings in `.env.example`). Console mode still prints codes for development. India SMS needs DLT registration
- **Account lockout:** 5 wrong passwords lock an account for 15 minutes (both settable); admins can unlock it from the Users tab
- **Audit log (admin):** searchable log of logins and failed logins, lockouts, password changes, user changes, quiz publish/unpublish/delete, result release, CSV imports and essay marking
- **Production safety:** the API refuses to start in production with a weak `JWT_SECRET`; strict CORS by default; general API rate limit; health check with a database ping; graceful shutdown; old OTP codes are cleaned up
- **Interactive learning module:** admins can assign it to student accounts or classes. Students get a zoomable solar-system explorer and an India geography page with interactive state and union-territory boundaries, hover/click details, and a left-to-right capital matching game covering all 28 states and 8 union territories. Map boundaries load from geoBoundaries (CC BY 2.5 IN) and require an internet connection. Class assignments also cover future members.
- **Database migrations:** see below
- **Automatic backups:** a `backup` container writes a database dump and an uploads archive to `./backups` every 24 hours and deletes ones older than 14 days (`BACKUP_INTERVAL_HOURS`, `BACKUP_KEEP_DAYS`)

### Migrations (do this once after your first start)
The first start creates the tables with `prisma db push`. Before going live, switch to migrations:
```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml exec api npm run migrate:baseline     # writes backend/prisma/migrations/00000000000000_init
git add backend/prisma/migrations && git commit -m "Baseline migration"
```
From then on the API applies migrations automatically when it starts (`prisma migrate deploy`). After you change `backend/prisma/schema.prisma`:
```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml exec api npm run migrate:new -- add_something   # writes the SQL for the change
# review the SQL, commit it, then restart:
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build api
```

### Backups and restore
Backups appear in `./backups` (`db_YYYY-MM-DD_HHMMSS.sql.gz` and `uploads_...tar.gz`). Copy that folder off the server regularly.
Restore (replaces the current data):
```bash
./scripts/restore.sh backups/db_2026-01-01_020000.sql.gz backups/uploads_2026-01-01_020000.tar.gz
```
Test a restore on a spare machine before you need it.

### Going live checklist
1. Set strong values in `.env`: `JWT_SECRET` (24+ random characters), the database passwords, and the seed admin password
2. Put HTTPS in front of the app (a reverse proxy such as Caddy or nginx with a certificate)
3. Turn on a real OTP provider (or leave `OTP_ENABLED=false`)
4. Run the migration baseline, and copy `./backups` somewhere safe
5. Log in as the admin, change the password, create teachers and students

## Notes
- Schema is applied with `prisma db push` for now. Switch to `prisma migrate` before production.
- Ideas for later: multi-institution support, mobile app, plagiarism checks, question tags, LMS integration.

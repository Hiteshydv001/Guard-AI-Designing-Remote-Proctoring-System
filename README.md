<p align="center">
  <img src="demo/logo-ai.png" width="120" alt="Guard AI logo"/>
</p>

<h1 align="center">Guard AI</h1>

<p align="center">
  Open-source, AI-proctored online exams: identity checks, live monitoring and evidence review, built to run on free tiers.
</p>

<p align="center">
  <a href="https://github.com/Hiteshydv001/Guard-AI-Designing-Remote-Proctoring-System/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Hiteshydv001/Guard-AI-Designing-Remote-Proctoring-System/actions/workflows/ci.yml/badge.svg"/></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"/></a>
  <img alt="Python 3.12" src="https://img.shields.io/badge/python-3.12-blue.svg"/>
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-black.svg"/>
  <a href="CONTRIBUTING.md"><img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg"/></a>
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#development-setup">Development setup</a> ·
  <a href="#free-deployment-guide">Deployment</a> ·
  <a href="#usage">Usage</a> ·
  <a href="#contributing">Contributing</a>
</p>

---

## Overview

Guard AI lets teachers run online exams that are proctored by computer-vision models running on the server. Teachers
build exams, manage students and batches, watch a live grid (or a student's live camera), and review flagged moments
with snapshot evidence. Students take exams in the browser with nothing to install. The whole stack is designed to
deploy for free (Render, Vercel, Neon, Backblaze B2, Clerk).

## Features

**For teachers and proctors**
- **Student management**: create student accounts (Clerk) with generated passwords, bulk import from CSV, email invites, reset passwords, link existing students by email
- **Batches**: group students into classes, assign exams to batches, and restrict an exam to assigned students only
- **Face ID**: upload a reference photo per student; the exam unlocks only when the live face matches, and identity is re-checked during the exam
- **Live video**: *Watch live* on any student shows their camera and microphone in real time over peer-to-peer WebRTC (video never touches the server); on demand only, and the student sees a "watching live" banner
- **Teacher assistant**: chat to create exams (AI writes the questions), invite students, publish and read results; powered by Groq, and anything that emails people, publishes or deletes waits for an explicit approval
- **Invitations**: branded invitation emails via Brevo or Resend (Clerk's email as fallback); revoked or expired links show a clear explanation
- **Exam builder**: single/multiple choice and written questions, explanations, schedule window, shuffled questions and options, pass mark, auto-terminate after *N* flags, duplicate exams
- **Live monitoring**: latest webcam frame per student, online status, identity badge, head-pose and object readings, risk score, warn or end an attempt in one click
- **Evidence review**: timeline of every AI and browser flag with snapshots, reference photo vs. live frame, manual identity approval, grading for written answers
- **Analytics and export**: score distribution, pass rate, per-question accuracy, flag breakdown, 14-day activity, CSV export

**For students**
- Assigned exams appear on the dashboard (or join with an access code)
- Guided pre-exam flow: camera and microphone check, identity verification, calibration, rules
- Distraction-free exam UI with question navigator, autosave, server-authoritative timer and auto-submit
- Results page with a per-question breakdown when the teacher enables it

**Server-side AI proctoring.** The browser uploads one compressed frame per second plus a short audio summary; all
analysis runs on the API server.

| Signal | Model / method |
| --- | --- |
| No face, a second face, someone walking past | **YuNet** face detector (OpenCV, MIT) and YOLOX person class; a single frame is enough for a second person |
| Head turned away, frequent head movement | **MediaPipe Face Landmarker** head pose against the student's calibrated neutral pose |
| Eyes off screen (left, right, down), frequent eye movement | Face Landmarker gaze blendshapes against the student's calibrated gaze, ignoring blinks |
| Talking, voices nearby, loud noise | Speech-band energy measured in the browser, plus mouth movement from the landmarker |
| Phone, book or notes, extra laptop | **YOLOX-Tiny** object detector (ONNX, Apache-2.0); one clear sighting is enough |
| Identity check and mid-exam swap | **SFace** face embeddings (OpenCV, Apache-2.0), cosine match against the teacher-uploaded photo |
| Camera covered | Frame brightness |
| Last-second cheating | The final frame is checked on submit; half-confirmed sightings are recorded |
| Tab switch, window blur, fullscreen exit, copy/paste, extra monitor | Browser events |

All models are permissively licensed (no AGPL), CPU-only and about 65 MB in total. Object detection runs on every
frame while the CPU has headroom and thins out under load, always running on frames with a suspicious cue such as eyes
or head down.

## Architecture

```
 Student browser ── frame + audio summary every ~1 s ──┐        ┌── Teacher browser (live grid)
        │                                              ▼        ▼
        │                       Next.js 15 on Vercel (Clerk auth, UI only)
        │                                     │  Bearer <Clerk session JWT>
        │                                     ▼
        │        FastAPI on Render ── verifies JWT (Clerk JWKS), Clerk Backend API for student accounts
        │         ├─ AI runtime: YuNet · Face Landmarker · SFace · YOLOX-Tiny (bounded worker pool, back-pressure)
        │         ├─ Per-attempt anomaly tracker and in-memory live cache (thumbnails never hit the database)
        │         ├─ WebRTC signaling for live video (offer/answer only)
        │         └─ Alembic-migrated schema
        │               │                                  │
        │               ▼                                  ▼
        │        Neon Postgres              Backblaze B2 / Cloudflare R2 (private bucket: evidence and
        │                                   reference photos, served through short-lived signed URLs)
        │
        └──────── peer-to-peer live video (WebRTC) ────────▶ Teacher browser
```

Design notes:
- **No video is stored.** Frames are analysed in memory; only flagged moments are saved as evidence snapshots. Live video goes browser to browser.
- **Answer keys never leave the server**; grading, timing, identity gating and auto-termination are server-authoritative.
- **Single API instance** by design: the AI runtime, live cache and live-video signaling are in-process.

## Technology stack

| Layer | Technology | Free hosting |
| --- | --- | --- |
| Frontend | Next.js 15 (App Router), React 19, Tailwind, shadcn/ui, Recharts | Vercel Hobby |
| Auth | Clerk (sessions and Backend API for student accounts) | Clerk free tier |
| Backend | FastAPI, SQLAlchemy 2 (async), Alembic, PyJWT, httpx | Render free web service |
| AI | OpenCV (YuNet, SFace), MediaPipe Tasks, ONNX Runtime (YOLOX) | Render (CPU) |
| Database | PostgreSQL | Neon free tier |
| Storage | S3-compatible object storage | Backblaze B2 (10 GB) or Cloudflare R2 |
| Assistant | Groq (`openai/gpt-oss-120b`, fallback `gpt-oss-20b`) | Groq free tier |
| CI | GitHub Actions: ruff, pytest on SQLite and Postgres, Docker smoke test, Next.js lint/typecheck/build, CodeQL | free for public repos |

## Development setup

**Prerequisites:** Node 20+ with pnpm, Python 3.12, and a free [Clerk](https://clerk.com) application with
*Email address* and *Password* sign-in enabled.

**1. Backend**

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate                          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
pip install --no-deps -r requirements-mediapipe.txt
python scripts/download_models.py               # ~65 MB of model weights into backend/models/
cp .env.example .env                            # set CLERK_ISSUER and CLERK_SECRET_KEY
uvicorn app.main:app --reload --port 8000 --env-file .env
```

Migrations run automatically on startup (a SQLite file, `guardai_dev.db`, locally). Run the tests with `pytest -q`;
set `TEST_DATABASE_URL` to a Postgres URL to run them against Postgres as CI does.

**2. Frontend**

```bash
cd main-web-vecel
pnpm install
cp .env.example .env.local                      # Clerk keys and NEXT_PUBLIC_API_URL=http://localhost:8000
pnpm dev                                        # http://localhost:3000
```

Sign up, choose **"I run exams"**, add a student under **Students** (copy the generated password), upload their
photo, create a batch, build an exam assigned to it and publish. Sign in as the student in a private window.

## Free deployment guide

| Piece | Free service | Holds |
|---|---|---|
| Database | [Neon](https://neon.tech) Postgres | users, exams, attempts, violations |
| Files | [Backblaze B2](https://www.backblaze.com/cloud-storage) (or any S3-compatible store, e.g. Cloudflare R2) | evidence snapshots, reference photos |
| API and AI models | [Render](https://render.com) free web service (Docker) | FastAPI, vision models, live state |
| Web app | [Vercel](https://vercel.com) | Next.js frontend |
| Auth | [Clerk](https://clerk.com) | sign-in, student accounts, invites |
| Assistant | [Groq](https://console.groq.com) | teacher chat assistant (optional) |

**1. Neon (database).** Create a project in **AWS ap-southeast-1 (Singapore)**, next to the Render service.
*Connect* → copy the **pooled** connection string (host contains `-pooler`) → `DATABASE_URL`. The `?sslmode=require`
suffix is handled, and migrations run automatically when the API starts.

**2. Backblaze B2 (files, 10 GB free, no card).** *Buckets → Create a Bucket*, **Private**; note its *Endpoint*
(e.g. `s3.us-west-004.backblazeb2.com`, region `us-west-004`). *Application Keys → Add a New Application Key* with
Read and Write on that bucket → `S3_ACCESS_KEY_ID` (keyID) and `S3_SECRET_ACCESS_KEY` (applicationKey). Evidence is
served through short-lived signed links, so the bucket never needs to be public. Any S3-compatible store works the same
way (Cloudflare R2: endpoint `https://<account>.r2.cloudflarestorage.com`, region `auto`).

**3. Clerk (auth).** Enable *Email address* and *Password* sign-in. Copy the publishable and secret keys;
*API keys → Frontend API URL* → `CLERK_ISSUER`. A development instance works on `*.vercel.app`; a production instance
needs your own domain.

**4. Render (API and AI).** *New → Blueprint* → this repo. Render reads [`render.yaml`](render.yaml): a free Docker
web service built from `backend/Dockerfile` (models baked in, health check `/health`, region Singapore). It asks for
the secrets: `DATABASE_URL`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`,
`CLERK_ISSUER`, `CLERK_SECRET_KEY`, `GROQ_API_KEY`, and `CORS_ORIGINS` / `FRONTEND_URL` set to your Vercel URL. Keep
**one instance** (the AI runtime and live state are in-process). Free services sleep after 15 minutes without traffic
and take about a minute to wake, so open the app a few minutes before an exam starts.

**5. Vercel (web).** Import the repo with **Root Directory** `main-web-vecel` and set the variables from
`main-web-vecel/.env.example`, with `NEXT_PUBLIC_API_URL=https://<your-api>.onrender.com` (no trailing slash).

**Optional: TURN relay for live video.** Live video connects peer to peer through public STUN servers, which works on
most networks. Very strict networks (some campus or office Wi-Fi, some mobile carriers) need a relay: create a free
TURN key in Cloudflare (*Realtime → TURN*) and set `CLOUDFLARE_TURN_KEY_ID` and `CLOUDFLARE_TURN_API_TOKEN` on Render.

**Optional: branded invitation emails.** [Brevo](https://www.brevo.com) is free for 300 emails a day and needs no
domain: verify your own address under *Senders*, create an API key, then set `BREVO_API_KEY` and
`EMAIL_FROM="Guard AI <you@gmail.com>"` on Render. Resend also works (`RESEND_API_KEY`) if you own a domain. Without
either, Clerk sends its plain invitation email. Render's free plan blocks SMTP, so Gmail SMTP is not an option.

> **Capacity on free tiers.** All models together use about 185 MB of RAM, well inside 512 MB. CPU is the limit:
> Render's free instance has 0.1 CPU, so a frame takes about 1.5–2 s and the server thins out object detection and
> asks browsers to send frames less often. Expect phones flagged in about 3–6 s with 1–3 simultaneous candidates,
> which suits a demo or a small class. On one full vCPU (e.g. Render Starter) the same code flags phones in about
> 1–1.5 s with around 5 candidates, and 8–11 under load.

## Project structure

```
├── backend/                          FastAPI service (Render)
│   ├── app/
│   │   ├── main.py                   app setup, lifespan (migrations, storage check, model loading), middleware
│   │   ├── api/                      routers: me, exams, monitor, students, candidate, assistant, live
│   │   ├── ml/                       detector.py (YuNet, Face Landmarker, SFace, YOLOX), tracker.py (rules),
│   │   │                             runtime.py (worker pool, adaptive scheduling, live cache)
│   │   ├── assistant/                Groq client and the assistant's tools
│   │   ├── services/                 exams, analytics, storage (S3 / Supabase / local), email, live video signaling
│   │   ├── core/                     config, db, security (Clerk JWT), clerk (Backend API client)
│   │   └── models.py · schemas.py
│   ├── alembic/                      migrations
│   ├── scripts/download_models.py
│   ├── tests/                        API flow, frame pipeline, anomaly rules, identity gate, live video, storage
│   └── Dockerfile                    (render.yaml lives at the repo root)
├── main-web-vecel/                   Next.js frontend (Vercel)
│   ├── app/
│   │   ├── page.tsx                  landing page
│   │   ├── (root)/proctor/           overview, exams (builder, live monitor, analytics), students and batches,
│   │   │                             attempt review, assistant
│   │   ├── (root)/candidate/         home (assigned exams, access code), results
│   │   └── exam/[attemptId]/         system check, identity, calibration, proctored exam
│   ├── components/                   app kit, proctor, students, exam, assistant, landing
│   └── lib/                          API client, types, live-video (WebRTC) module
└── .github/                          CI workflow, Dependabot config
```

## Usage

1. **Teacher:** *Students → Add student* (or *Import CSV*), upload a reference photo, then *Batches → New batch*.
2. **Teacher:** *Exams → New exam*, assign the batch, *Publish*.
3. **Student:** sign in, open the exam from the home screen, complete the camera check, identity check and calibration, take the exam and submit.
4. **Teacher:** follow the *Live* tab while it runs (*Watch live* for a student's camera); use *Results* and *Analytics* afterwards, and open any attempt for evidence and grading.

## Featured in

<table>
  <tr>
    <td><img src="https://www.socialwinterofcode.com/SWOC_W_Black.png" width="160" loading="lazy" alt="Social Winter of Code"/></td>
    <td><b>Social Winter of Code</b><br/>An initiative that introduces students to open source through collaboration and development.</td>
  </tr>
  <tr>
    <td><img src="https://github.com/user-attachments/assets/0ed89b16-a3f4-4492-9887-497cfe7e4174" width="160" loading="lazy" alt="Delta Winter of Code"/></td>
    <td><b>Delta Winter of Code</b><br/>Gives students the opportunity to contribute to meaningful open-source projects and grow their skills.</td>
  </tr>
  <tr>
    <td><img src="https://media.licdn.com/dms/image/v2/C560BAQEp7MUBpYE93g/company-logo_200_200/company-logo_200_200/0/1630672259441/jwoc_logo?e=2147483647&v=beta&t=wgkKrzLc-UxgSCnWShwkjn_zTXQnaa0_4cmbv4fN4PA" width="160" loading="lazy" alt="JWoC"/></td>
    <td><b>JWoC</b><br/>A mentored program for students and first-time contributors, with projects selected for the coding period.</td>
  </tr>
</table>

## Contributing

Contributions of every size are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and conventions:
fork the repository, create a branch, make your change with tests, and open a pull request. Issues labelled
`good-first-issue` are a good place to start, and questions are welcome in
[GitHub Discussions](https://github.com/Hiteshydv001/Guard-AI/discussions/categories/general).

Feedback on the project is also welcome through this
[short form](https://docs.google.com/forms/d/e/1FAIpQLSdqqOSG82asLvwYaL6YfR35y2m6t_x_j7SHeS3W4636mzM-oQ/viewform?usp=dialog).

## Community

- [Discord](https://discord.gg/pBasetQn)
- [LinkedIn](https://www.linkedin.com/in/hitesh-kumar-aiml/)
- [X (Twitter)](https://x.com/Hitesh_0003)
- Maintainer email: hiteshofficial0001@gmail.com

### Contributors

<a href="https://github.com/Hiteshydv001/Guard-AI/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Hiteshydv001/Guard-AI" alt="Contributors"/>
</a>

## License

MIT. See [LICENSE](LICENSE).

## Acknowledgments

Thanks to all contributors, to [Social Winter of Code](https://swoc.tech) for selecting the project, and to the
open-source projects it builds on, including FastAPI, OpenCV, MediaPipe, ONNX Runtime and Next.js.

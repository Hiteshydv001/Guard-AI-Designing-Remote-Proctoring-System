# Contributing to Guard AI

Thanks for helping improve Guard AI, an open-source, AI-proctored exam platform. This guide covers how to set up the
project, how changes are made and reviewed, and how the Social Winter of Code (SWoC) points work.

## Getting set up

Follow [Development setup](README.md#development-setup) in the README. In short:

```bash
# backend (FastAPI)
cd backend
python -m venv .venv && .venv/Scripts/activate      # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
pip install --no-deps -r requirements-mediapipe.txt
python scripts/download_models.py
cp .env.example .env
uvicorn app.main:app --reload --port 8000 --env-file .env

# frontend (Next.js)
cd main-web-vecel
pnpm install
cp .env.example .env.local
pnpm dev
```

## Making a change

1. Fork the repository and create a branch from `main` with a descriptive name, e.g. `fix/exam-timer-drift` or
   `feat/question-bank`.
2. Keep each pull request focused on one change. Open an issue first for larger features so the approach can be agreed.
3. Add or update tests for behaviour you change. Backend tests live in `backend/tests/`.
4. Run the same checks CI runs before pushing:

   ```bash
   # backend
   cd backend
   ruff check . && ruff format --check .
   pytest -q
   # optional: run against Postgres like CI does
   TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/guardai_test pytest -q

   # frontend
   cd main-web-vecel
   pnpm lint && pnpm exec tsc --noEmit && pnpm build
   ```

5. Write commit messages in the imperative mood with a short summary line, e.g. `Fix duplicate exams in student list`,
   and explain the why in the body when it isn't obvious.
6. Open a pull request against `main`. Describe what changed, why, and how you tested it; include screenshots for UI
   changes.

CI runs lint, type checks, the backend tests on SQLite and Postgres, a Docker build with a smoke test, the production
frontend build and CodeQL. A pull request is ready for review once CI is green.

## Code guidelines

- **Backend:** Python 3.12, async SQLAlchemy, formatted and linted with ruff (configuration in `backend/pyproject.toml`).
  Keep database queries portable across SQLite and Postgres.
- **Frontend:** TypeScript, Next.js App Router, Tailwind and the shared components in `components/app/kit.tsx`.
  Follow the existing design tokens rather than hard-coded colours.
- **Secrets:** never commit `.env` files or keys. New settings go into the relevant `.env.example` with a comment.
- **Models:** any new model must be permissively licensed (no AGPL) and run on CPU.

## Troubleshooting

- **Missing dependencies:** re-run the install commands above. MediaPipe is installed with `--no-deps` on purpose.
- **AI engine shows "Starting…":** the models load in the background for a few seconds after the API starts; check that
  `python scripts/download_models.py` completed.
- More answers are in the [FAQ](FAQ.md).

## Social Winter of Code (SWoC)

Guard AI takes part in [Social Winter of Code](https://www.socialwinterofcode.com/project), a mentored open-source
program. Merged contributions earn points by issue level:

| Level | Points |
| --- | --- |
| Beginner | 20 |
| Intermediate | 30 |
| Advanced | 40 |

<p align="center">
  <img src="images/points.png" alt="SWoC points by issue level" width="400"/>
</p>

You can find the project on the [SWoC website](https://www.socialwinterofcode.com/project) and discuss it on the
[SWoC Discord](https://discord.gg/wyeWZ2zP).

<p align="center">
  <img src="images/project.png" alt="Guard AI on the SWoC project list" width="400"/>
</p>

## Feedback

Suggestions are welcome through this
[short feedback form](https://docs.google.com/forms/d/e/1FAIpQLSdqqOSG82asLvwYaL6YfR35y2m6t_x_j7SHeS3W4636mzM-oQ/viewform?usp=dialog).

## Community

- [Discord](https://discord.gg/pBasetQn)
- [LinkedIn](https://www.linkedin.com/in/hitesh-kumar-aiml/)
- [X (Twitter)](https://x.com/Hitesh_0003)
- Maintainer email: [hiteshofficial0001@gmail.com](mailto:hiteshofficial0001@gmail.com)

<p align="center">
  <img src="images/discord.png" alt="Guard AI Discord" width="400"/>
</p>

## Contributors

<a href="https://github.com/Hiteshydv001/Guard-AI/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Hiteshydv001/Guard-AI" alt="Contributors"/>
</a>

# Our City (OCOR) — CI/CD, Testing & Backend Connection Guide

## 1. Local & CI Commands
- **Lint & Typecheck**: `npm run lint` (runs `tsc --noEmit --noUnusedLocals --noUnusedParameters`)
- **Automated Tests**: `npm test` (runs `tsx --test tests/*.test.ts`)
- **Production Build**: `npm run build`
- **Full-Stack Server**: `npm start` (serves `dist/` + proxies `/api/*` and `/uploads/*` to `OCOR_BACKEND_URL`)

## 2. GitHub Workflows Included
1. **`.github/workflows/ci.yml`** — Runs lint, tests, and Vite build on every push/PR.
2. **`.github/workflows/deploy-pages.yml`** — Runs lint, tests, builds with `VITE_BASE_PATH="/<repo-name>/"` and `VITE_API_BASE_URL`, adds `404.html` SPA fallback, and deploys to GitHub Pages.

## 3. Exact Backend Change Needed for GitHub Pages (`FastAPI` on Railway)
Because GitHub Pages serves static files from `https://<your-username>.github.io`, your Railway FastAPI backend (`https://better-urban-production.up.railway.app`) must allow browser CORS requests from your GitHub Pages origin.

Add this to your FastAPI app (`main.py`) on Railway:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://datadebuggers005.github.io",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

## 4. Exact GitHub Secrets to Add
In your GitHub repository (`Settings → Secrets and variables → Actions → New repository secret`):
- **`VITE_API_BASE_URL`**: `https://better-urban-production.up.railway.app`

Then enable **Settings → Pages → Build and deployment → Source: GitHub Actions** and re-run the workflow.

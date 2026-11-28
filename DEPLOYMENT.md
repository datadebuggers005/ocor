# Our City (OCOR) — CI/CD, Testing & Secrets Connection Guide

## 1. Local & CI Commands
- **Lint & Typecheck**: `npm run lint` (runs strict `tsc --noEmit --noUnusedLocals --noUnusedParameters`)
- **Automated Tests**: `npm test` (runs `tsx --test tests/ocor.test.ts`)
- **Production Build**: `npm run build`
- **Full-Stack Server**: `npm start` (serves `dist/` + proxies `/api/*` and `/uploads/*` to `OCOR_BACKEND_URL`)

## 2. GitHub Workflows Included
1. **`.github/workflows/ci.yml`** — Runs on every push and pull request (`npm ci`, `npm run lint`, `npm test`, `npm run build`).
2. **`.github/workflows/deploy-pages.yml`** — Runs on pushes to `main` (or manual dispatch), builds with `VITE_BASE_PATH="/<repo-name>/"` and `VITE_API_BASE_URL`, copies `dist/index.html` to `dist/404.html`, and deploys to **GitHub Pages**.

## 3. Secrets Needed to Connect Frontend & Backend

### A. AI Studio / Node Full-Stack Hosting Secrets (Server Runtime)
Configure these in **AI Studio Secrets** (or your Node server host):
- `OCOR_BACKEND_URL`: `https://better-urban-production.up.railway.app`
- `ALLOWED_ORIGIN`: Set to your GitHub Pages origin (e.g. `https://<your-github-username>.github.io`) if you want your hosted `server.ts` instance to act as the CORS-enabled API proxy for GitHub Pages.
- `GEMINI_API_KEY`: Optional server-side Gemini key if adding server AI endpoints.

### B. GitHub Repository Secrets (`Settings → Secrets and variables → Actions`)
Because `https://better-urban-production.up.railway.app` blocks direct browser CORS requests from other domains, static **GitHub Pages** builds must point `VITE_API_BASE_URL` to either:
1. A CORS-enabled URL of your Node proxy (`server.ts` deployed on Cloud Run / Render / Railway with `ALLOWED_ORIGIN=https://<your-github-username>.github.io`), **OR**
2. Your Railway backend directly once CORS (`Access-Control-Allow-Origin`) is enabled on FastAPI for `https://<your-github-username>.github.io`.

Add this **Repository Secret** in GitHub:
- **`VITE_API_BASE_URL`**: `https://<your-proxy-or-cors-enabled-backend-url>` (no trailing slash)

Optional **Repository Variable** in GitHub (`Variables` tab):
- **`VITE_BASE_PATH`**: `/` if using a custom domain on GitHub Pages (defaults automatically to `/<repo-name>/` in `deploy-pages.yml`).

### C. Enable GitHub Pages
In your GitHub repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

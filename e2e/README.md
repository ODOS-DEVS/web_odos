# ODOS end-to-end tests (Playwright)

Runs against **staging** by default (`staging.odos.market`, `admin-staging.odos.market`,
`appbe-staging.odos.market/api`). Override with `E2E_BASE_URL`, `E2E_ADMIN_URL`, `E2E_API_URL`.

```bash
# public (logged-out) journeys only — no password needed
pnpm e2e -g public

# everything: shopper (user2), vendor (user10, "Dimar Beauty Hub"), admin (user1)
ODOS_E2E_PASSWORD=… pnpm e2e

# opt-ins
E2E_PLACE_ORDER=1   # pay a tiny (≤ GH₵100) order with the ODOS wallet, if the balance covers it
E2E_MUTATE=1        # admin: hide → restore one review

# layout / mobile sweep: every route × 360/390/768/1280
ODOS_E2E_PASSWORD=… pnpm e2e:sweep
SWEEP_WIDTHS=360,1280 SWEEP_AREAS=public pnpm e2e:sweep
SWEEP_OUT=/tmp/sweep pnpm e2e:sweep      # default e2e/.sweep → report.md, report.json, <width>/*.png
```

- The password is read from `ODOS_E2E_PASSWORD` only. Never write it to a file.
- `auth.setup.ts` logs each role in once and saves `e2e/.auth/<role>.json` (gitignored; it holds live tokens).
  Without the password, the logged-in tests skip.
- Browser: Google Chrome (`channel: "chrome"`) if it's installed, otherwise `E2E_CHROME_PATH`, otherwise Brave.
  CI uses Playwright's bundled Chromium. Playwright always uses its own throwaway profile.
- Workers are capped at 2 to keep memory use low.
- Projects: `desktop` (1280×800) and `phone` (390×844, touch). Run only one with `--project=phone`.
- Sweep routes live in `support/routes.ts`. Add new pages there. Ids are discovered from the API at runtime.
- CI: `.github/workflows/e2e.yml` runs nightly and from workflow_dispatch. It needs the repo secret `ODOS_E2E_PASSWORD`.

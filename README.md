# learninggerman

A personal German learning app built around one learner's life: gym, climbing, games, Instagram and dating, in Zürich. One web app on the phone's home screen is the whole system: placement test, daily lesson, capture, spaced-repetition review with a gym mode, and a Züritüütsch layer beside Swiss Standard German.

## Run it locally (DEV)

```sh
npm install
cp .env.example .env   # optional: add ANTHROPIC_API_KEY for generated lessons
npm run dev            # client on http://localhost:7443, API on 7444
```

Without `ANTHROPIC_API_KEY` the app runs a demo tutor that builds lessons from the starter deck.

## Checks

```sh
npm run typecheck
npm test
npm run build
```

## Configuration

| Variable | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Enables Claude lessons and capture (`claude-opus-5-5`) |
| `APP_PASSCODE` | Passcode for the login screen; required in production |
| `SESSION_SECRET` | Signs the session cookie; required in production |
| `DB_PATH` | SQLite file, `/data/app.db` on Fly |

## Shipping

Trunk model: branch off `main`, open a PR, squash-merge. A merge to `main` deploys staging (`learninggerman-staging` on Fly.io). After validation, run the **Promote to production** workflow with the commit SHA; it deploys the same image to `learninggerman`.

Setup still needed (issue #8): create both Fly apps with a `data` volume, set `ANTHROPIC_API_KEY`, `APP_PASSCODE` and `SESSION_SECRET` as Fly secrets, and add `FLY_API_TOKEN` as a GitHub Actions secret.

See [CHANGELOG.md](CHANGELOG.md) for changes.

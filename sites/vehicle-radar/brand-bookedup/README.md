# BookedUp brand kit (shell)

Status: **shell**. The owner keeps creative direction. This folder sets the direction and file layout. Codex fills in the finished assets.

Preview the guide: `/brand-bookedup/guide.html` (noindex).

## Direction (from the owner, Dec 2, 2026)

- **Electric green, black and white.** The colors should pop.
- **Dark mode feel.** Pages are dark first. Light versions are the exception.
- BookedUp is for any local service business (plumbing, HVAC, pest, auto, cleaning and so on). Don't use car-only imagery in core brand assets.
- Keep the "powered by Chill Pros" endorsement until the owner says otherwise.

## Files

| Path | State | What it is |
| --- | --- | --- |
| `tokens.json` | draft | Source of truth for colors, fonts and radius |
| `tokens.css` | draft | The same tokens as CSS variables (`--bu-*`), plus button, chip and wordmark classes |
| `guide.html` | draft | One-page brand guide that renders the tokens |
| `logo/wordmark.svg` | placeholder | Live text, not outlined |
| `logo/mark.svg` | placeholder | "B" plus an up arrow, used as the app icon and favicon source |
| `logo/lockup.svg` | TODO | Wordmark plus "powered by Chill Pros" |
| `logo/favicon.ico`, `favicon-16.png`, `favicon-32.png`, `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | TODO | Exported from the final mark |
| `social/og-image.png` (1200x630) | TODO | Dark, wordmark, one line of copy |
| `social/square.png` (1080x1080) | TODO | For Instagram and Facebook |

## Codex checklist

1. Wait for the owner to approve a final mark and display font. Until then, refine the placeholders but don't call them final.
2. Outline the wordmark text to paths so it renders without the font.
3. Export the icon and social files listed above from `logo/mark.svg`. Keep them dark.
4. Check contrast. Green text is only allowed on black or carbon backgrounds. Buttons use `--bu-electric-ink` text on green.
5. Wire it in, but only once the owner approves:
   - point `--bu-accent` in `/bookedup.css` at `--bu-electric`;
   - switch `--go` in `/shops.html` from `#3DDC84` to `#39FF14`;
   - add the favicon and og:image to `/shops.html`.
6. Run `npm test` and `node tests/build.mjs` from `sites/vehicle-radar`.

## Do not touch

- `/brand/*`. That's the V Performance and Chill Pros client brand, not BookedUp.
- Anything that handles payments or billing (`api/_billing.js`, `api/bill*.js`, and the Chill Pros payment files frozen in the root `CLAUDE.md`).

# Qianyi draw system

## Route map

| Source URL | Local route | Files |
| --- | --- | --- |
| `https://qianyi-draw-system.vercel.app/` | `/` | `src/app/page.tsx`, `src/components/sites/qianyi-draw-system/raffle-app.tsx`, `src/app/globals.css` |

The single route contains the setup screen, live draw, and completion screen as application states.

## Page brief

- **Visual direction:** dark midnight navy with gold accents and a slot-machine / prize-night theme. Taiwanese Traditional Chinese content uses Noto Sans TC.
- **Setup layout:** centered shell capped at about 980 px, header above a rounded navy panel. The panel has an intro, three source tabs, excluded-name field, prize rows, eligible count, and full-width entry action. Desktop padding is about 36 px; mobile uses about 18 px.
- **Stage layout:** compact branded header and sound controls, a full-width draw-status bar, then a large slot-machine panel beside a winner list. On narrow screens these stack vertically; the machine and winner list remain visible without horizontal overflow.
- **States:** Google CSV / sheet URL, manual names, saved templates, exclusions, and prize name/count/order. A pull starts a reel animation, selects one eligible name, and pauses for in-person confirmation or a redraw. Confirmation advances to another slot or the next prize. The end state lists all confirmed winners.
- **Source interactions observed:** manual list and prize entry enable the stage; the lever animates for about 3 seconds; the winner card requires a presence confirmation; remaining entrants decrease after a winner is selected.

## Assets

| Source URL | Local path | Use |
| --- | --- | --- |
| `/teacher-ark-community-logo.png` | `public/sites/qianyi-draw-system/teacher-ark-community-logo.png` | Header mark |
| `/raffle-award-ribbon.png` | `public/sites/qianyi-draw-system/raffle-award-ribbon.png` | Setup-page decoration |
| `/raffle-slot-machine.png` | `public/sites/qianyi-draw-system/raffle-slot-machine.png` | Draw-stage machine |
| `/raffle-side-ornament.png` | `public/sites/qianyi-draw-system/raffle-side-ornament.png` | Winner-panel decoration |
| Google Fonts `Noto Sans TC` | Remote stylesheet in `src/app/layout.tsx` | Source typeface |

The four PNGs were bundled from assets observed on the rendered source page. The source page's favicon returned 404 and is not needed for the recreation.

# Pickup route

A phone app for after-school pickups. Load the week's route PDF (or a CSV) and it shows only the kids
you're picking up that day, by school and release time. Tap **Pick up** when you have a child,
**Out?** if they called out, and **+ Add child** for a last-minute add.

**Privacy:** everything runs on the phone. The PDF is read inside the browser and never uploaded.
Picks and taps are saved only on that phone (Settings → More → "Delete all route data from this phone"
clears them). The app makes no outside network requests and works offline once opened.
No AI is involved.

## Put it on GitHub Pages (free)

1. Sign in at github.com and create a **new repository** (e.g. `pickups`). It can be public:
   the code holds no kids' info, only the app itself.
2. In the repo tap **Add file → Upload files**, select **all the files** in this folder, and commit.
3. Go to **Settings → Pages**. Under *Build and deployment* choose **Deploy from a branch**,
   branch **main**, folder **/ (root)**, then **Save**.
4. After a minute the site is live at `https://YOUR-USERNAME.github.io/pickups/`.

## Install it on a phone

- **iPhone:** open the link in Safari → Share → **Add to Home Screen**.
- **Android:** open it in Chrome → ⋮ menu → **Install app** (or *Add to Home screen*).

Each coworker installs from the same link. Everyone's data stays on their own phone.

## Updating the app

Upload the changed files to the repo, and change `VERSION` in `sw.js` (e.g. `pickups-v2`)
so installed phones pick up the new version the next time they open it.

## CSV format

One row per child, with headers:
`School, Phone, Address, Note, Mon Time, Tue Time, Wed Time, Thu Time, Fri Time, Last, First, Grade, Teacher, Room, Booster, Mon, Tue, Wed, Thu, Fri, Parent`
(day columns: `1` = picked up that day). Use **More → Copy route as CSV** to get one to start from.

Includes pdf.js (Apache 2.0, see `pdfjs-LICENSE`) and the Archivo font (SIL OFL, see `archivo-font-LICENSE.txt`).

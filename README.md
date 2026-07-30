# DevOps Diary · learn DevOps in plain language ∞

A free 12-chapter field diary for learning DevOps: Linux, Git, CI/CD, Docker,
Kubernetes, Terraform, observability and on-call. Every topic is explained in
easy language with a real-life analogy and a lab you can actually run, then
drilled in a browser arcade until it sticks.

No signup, no accounts, no cloud bill, no video paywall. Ships as a static site
and as a signed Android APK.

**Live:** <https://devops.13-61-25-153.sslip.io/> · **App:**
[`devopsdiary.apk`](https://devops.13-61-25-153.sslip.io/devopsdiary.apk)

## Three passes over every topic

The whole site is built on one idea — most DevOps material either drowns you in
vocabulary or hands you commands to copy with no idea what they do. So each
topic gets explained three times:

1. **Plain language** — what the thing is, what problem it was invented for, and
   where it sits in the pipeline, with jargon defined the first time it appears.
2. **A real-life analogy** — mapped to something you have already lived through:
   a tiffin box, a kitchen at dinner rush, a hostel water tank, an airport
   security queue.
3. **Hands on the keys** — a short lab with the exact commands, the output to
   expect, and one thing to deliberately break, because you only learn a system
   by watching it fail.

## Features

- **12 chapters**, each with a sticky table of contents, terminal transcripts,
  labs, takeaways and **3 inline quizzes** (36 in total) that explain *why* a
  wrong answer is wrong.
- **A 7-game arcade** that drills the things beginners get wrong in interviews
  and at 3 a.m. — see below.
- **A 26-card cheat sheet** covering the shell, permissions, pipes, processes,
  SSH, DNS, ports, HTTP/TLS, nginx, Git, Docker, Compose, Kubernetes and more.
  Printable straight from the browser.
- **A 4-week plan** — ground floor (01–04), automate the boring (05–06), run it
  like production (07–09), keep it alive (10–12).
- **A pipeline board** on the landing page that doubles as the syllabus: twelve
  stages, each one a chapter, marked off as you finish them.
- **Progress tracking** in `localStorage` — no account, no server, nothing
  leaves the device.
- **Light and dark themes**, defaulting to your system preference.
- **Mobile-first pass** — 42px touch targets on coarse pointers, a scrollable
  nav drawer, contained sideways scrolling on code blocks and tables, and the
  drifting cloud layers stop below 700px so the compositor can idle on a phone.
- **No build step and no dependencies** — plain HTML, one stylesheet, two
  scripts. Google Fonts is the only third-party request.

## The chapters

| # | Chapter |
|---|---|
| 01 | [Foundations: what DevOps actually is](chapters/01-foundations.html) |
| 02 | [Linux and the shell you live in](chapters/02-linux.html) |
| 03 | [Networking without the textbook](chapters/03-networking.html) |
| 04 | [Git, branches and working with humans](chapters/04-git.html) |
| 05 | [Continuous integration: the robot reviewer](chapters/05-ci.html) |
| 06 | [Containers and Docker](chapters/06-docker.html) |
| 07 | [Kubernetes, explained slowly](chapters/07-kubernetes.html) |
| 08 | [Infrastructure as code](chapters/08-iac.html) |
| 09 | [Continuous delivery and releasing safely](chapters/09-release.html) |
| 10 | [Observability, alerting and on-call](chapters/10-observability.html) |
| 11 | [DevSecOps: security you can automate](chapters/11-devsecops.html) |
| 12 | [Portfolio, interviews and what comes next](chapters/12-career.html) |

The pipeline board on the landing page is keyed to these but is not a 1:1 map —
its "automated tests" stage points into chapter 05 and its "security scan" stage
into chapter 11.

## The arcade

Seven games in [`games.html`](games.html), all logic in
[`assets/js/games.js`](assets/js/games.js). Every wrong answer comes with the
reason.

| Game | What it drills |
|---|---|
| **Pipeline Builder** | Order the 8 stages of a real deployment. Tap to place or drag. |
| **Terminal Trainer** | 30 tasks: you get the goal, you type the command. Flags in any order, short forms accepted. |
| **Container or VM?** | Sort 16 statements into the right bin — the question almost every DevOps interview opens with. |
| **YAML Doctor** | Five patients, each an error message and a manifest — click the line at fault. Four Kubernetes, one GitHub Actions workflow. |
| **Incident Room** | Survive a timed 3 a.m. incident by choosing what to check first. |
| **Tool Match** | Memory game over 8 tool/purpose pairs. |
| **Interview Blitz** | 41 questions, 20 seconds each, scored on streak. |

## Project layout

```
index.html               Landing page: hero, pipeline board, chapters, 4-week plan
games.html               The arcade (7 games)
cheatsheet.html          26-card one-page reference, print-friendly
chapters/01-…-12-….html  The twelve chapters
assets/css/style.css     The whole design system — one file, no preprocessor
assets/js/site.js        Theme, nav, scroll reveal, pipeline board, progress, quizzes
assets/js/games.js       All seven games
android/                 Android APK build (manual, gradle-free) — see android/README-apk.md
```

## Run locally

It's a static site with no build step — serve the project root with any static
file server:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` over `file://` mostly works too, but a real server avoids
relative-path and storage quirks.

## Design notes

The look is a "plotter print" system: cool paper, ink navy, blueprint cobalt and
signal magenta, with a fixed daytime sky and three parallax cloud layers built
entirely from CSS radial gradients — no images, so they cost nothing to load and
recolour themselves for dark mode.

Two things in [`style.css`](assets/css/style.css) are deliberate and worth
knowing before you change them:

- The sky's zenith is capped at `#bcdef7` because the sky is fixed and scrolling
  body text passes over every stop — it is the darkest blue that still clears
  4.5:1 against `--ink-soft`.
- Large bands frost heavily over the sky, but cards holding body text stay
  near-solid (`--frost-card`), because readability beats the view. Buttons,
  quiz options, bins, tiles and terminals are left fully opaque on purpose.

## Deployment

Served as static files by `pm2 serve` on port 5009 (pm2 process `devopsdiary`),
with nginx terminating TLS and proxying to it:

```bash
pm2 serve /var/www/devOpsdiary 5009 --name devopsdiary
```

The nginx vhost (`/etc/nginx/sites-available/devopsdiary.conf`) additionally:

- sets a tight CSP — there are no inline scripts and no user data, so
  `style-src` needs `'unsafe-inline'` only for the one-off `style=""` attributes
  in the markup;
- strips the wide-open CORS header `pm2 serve` stamps on every response;
- returns 404 for dotfiles and for `/android/`, since the site root is the whole
  project directory and the APK build tree is not part of the site;
- serves `.apk` as `application/vnd.android.package-archive` with a download
  prompt, because `pm2 serve` hands it out as `text/plain`.

## Android app

A WebView shell around the hosted site, built without gradle (friendly to
low-RAM servers) by [`android/build.sh`](android/build.sh). Full notes in
[`android/README-apk.md`](android/README-apk.md).

```bash
KS_PASS=your-keystore-password ./android/build.sh   # -> devopsdiary.apk
```

Needs `/opt/android-sdk` (build-tools 34), a JDK and Python with Pillow. The
script renders the launcher icons, compiles, dexes, aligns, signs, verifies, and
copies the APK to the site root where the footer links to it. It is a thin
wrapper with no offline bundle, so it needs a connection.

> ⚠️ The keystore lives **outside this repo** at `~/keys/devopsdiary.keystore`
> (override with `KEYSTORE=...`) and its password is read from `KS_PASS` —
> neither is committed. This project directory is the nginx web root, so
> anything inside it is publicly downloadable; a keystore under `android/` would
> hand out your app-signing key.

> ⚠️ Keep that keystore backed up. Android ties updates to the signing key, and
> a build with no keystore at that path quietly generates a *new* one rather
> than failing — so a fresh clone on another machine produces an APK that cannot
> update an already-installed one.

## Privacy

There is no backend, no analytics and no accounts. Chapter progress, quiz
results, game scores and your theme choice are kept in `localStorage` under
`devopsdiary.progress.v1` and `devopsdiary.theme`, and never leave the browser.
Clearing site data resets everything.

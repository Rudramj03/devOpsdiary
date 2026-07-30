# DevOps Diary Android app

A WebView shell around the hosted site, built with the same manual pipeline as
the other apps on this host (Nightbox, Rasoi, CineBox, …) — raw Android SDK,
no Gradle, so it builds on a low-RAM box.

The app is a thin wrapper: it loads `https://devops.13-61-25-153.sslip.io/`
and maps the hardware Back button onto WebView history so chapter-to-chapter
navigation behaves. There is no offline bundle — it needs a connection.

## Build

```sh
KS_PASS=<keystore password> ./build.sh     # -> ../devopsdiary.apk
```

Needs `/opt/android-sdk` (build-tools 34), a JDK and Python with Pillow, all
already on this host. The script renders the launcher icons, compiles, dexes,
aligns, signs, verifies, and copies the result to the site root as
`devopsdiary.apk`, which the footers link to.

`build/` and the rendered launcher PNGs are generated here and are gitignored.

## Signing key

`~/keys/devopsdiary.keystore` (alias `devopsdiary`) is generated on first build
and reused after. It lives outside the repo on purpose: this project directory
*is* the web root, so anything under it is potentially downloadable.

Android ties app updates to the signing key, so **keep this keystore** — lose
it and the only way to update an installed app is to uninstall and reinstall.
Note that a build with no keystore at that path quietly generates a *new* one
rather than failing, so a fresh checkout on another machine will produce an APK
that cannot update the one already installed. Back the keystore up, and pass
`KEYSTORE=...` to build against a copy somewhere else.

## Icon

`make_icons.py` draws the mark from scratch with Pillow — a white lemniscate on
the brand magenta (`--magenta`, `#d6215f`), matching the site favicon. It emits
legacy (rounded square), round (circle) and adaptive (separate background and
foreground layers) variants for every density. Re-run it alone to preview a
change; `build.sh` runs it as step 1 anyway.

## nginx

Two blocks in `/etc/nginx/sites-available/devopsdiary.conf` exist for this app:

- `location ~ ^/android/ { return 404; }` — keeps this build directory off the
  public site. It must stay above the other two regex locations.
- `location ~* \.apk$` — `pm2 serve` hands `.apk` files out as `text/plain`,
  which browsers render instead of downloading; this sets the right MIME type
  and forces an attachment.

## Bumping a version

Edit `android:versionCode` and `android:versionName` in `AndroidManifest.xml`
and rebuild. `versionCode` must increase for a device to accept the update.

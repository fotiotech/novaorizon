# Deep-link verification files

These are the public domain-verification files that make normal
`https://novaorizon.com/...` links open the app (Android App Links / iOS
Universal Links). They are served by the **Vercel-hosted storefront**, not by
the API on Railway.

Generate the real files instead of editing the templates:

```powershell
# Android fingerprint (create the keystore first if needed)
powershell -ExecutionPolicy Bypass -File scripts/create-android-signing.ps1

# Generate (partial is supported: android-only or ios-only)
node scripts/generate-deep-link-files.mjs --android-sha256 "AA:BB:...:FF"
node scripts/generate-deep-link-files.mjs --apple-team-id "A1B2C3D4E5"
```

That creates:

- `assetlinks.json` — Android: package `com.novaorizon.novaorizon` + release
  signing SHA-256 fingerprint(s). Never commit a debug-keystore fingerprint.
- `apple-app-site-association` — iOS: `TEAMID.com.novaorizon.novaorizon` +
  content paths. Served as `application/json` by
  `client/next.config.mjs` headers.

Commit + deploy the client to Vercel. See `app/DEEP_LINKS.md` for the full
checklist and verification commands.

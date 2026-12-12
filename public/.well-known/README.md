# Deep-link verification files

Both files in this directory are **deployment artifacts** for native deep links.
Only the real files (`assetlinks.json`, `apple-app-site-association`) are served;
the `.template` files document the required shape.

- Android: copy `assetlinks.json.template` → `assetlinks.json` after adding the
  **release** signing SHA-256 fingerprint(s). Never use the debug keystore
  fingerprint.
- iOS: copy `apple-app-site-association.template` →
  `apple-app-site-association` after replacing `TEAMID` and the bundle id, and
  keep it served as `application/json`.

See `app/DEEP_LINKS.md` for the full checklist.

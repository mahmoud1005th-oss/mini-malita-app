# Mini Malita

The game is the JavaScript in `app/src/main/assets/` - the same engine, weapons,
maps and art as the web build. The Android app is a WebView around it, plus the
two things a phone needs that a browser cannot do:

- `GameServer.kt` serves the game's files to the app's own WebView (ES modules
  need an http origin) and relays room frames between phones on the hotspot.
- `Discovery.kt` shouts the host's name over UDP once a second so the other
  phones see it in a list without typing anything.

The authoritative simulation stays in the host phone's page, so there is one
copy of the physics and no drift.

## Building

Push to `main`. The workflow builds a signed APK and publishes it as a release.

Four repository secrets must exist before the first build:

| secret | what it is |
| --- | --- |
| `SIGNING_KEYSTORE_BASE64` | the release keystore, base64 encoded |
| `SIGNING_STORE_PASSWORD` | keystore password |
| `SIGNING_KEY_ALIAS` | key alias |
| `SIGNING_KEY_PASSWORD` | key password |

The same key must be used for every build: that is what lets an update install
over the previous version without uninstalling.

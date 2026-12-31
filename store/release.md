# Putting the game on the Play Store, from a phone

What only the owner of the game can do. Everything else is ready in this folder and in `assets/store/`.

1. **Open a developer account** at play.google.com/console. Google asks for a one-time fee (25 US dollars when this was written), an ID and a phone number. Use the browser in "Desktop site" mode.
2. **Create app**: name, English (India), Game, Free. Fill in the pages it lists with the answers in `listing.md`.
3. **Testing, Internal testing, Create release.** Accept Play App Signing, upload the `.aab` file and add your own e-mail address as a tester. Open the link it gives on the phone and install from there. First remove the copy that came from the chat: it is signed with another key, so the store's copy cannot install over it, and its progress goes with it.
4. **Closed testing.** For a new personal account Google asks for at least 12 testers who stay in for 14 days in a row before the game may go public. Friends are fine.
5. **Production**: apply, then release. The first review can take a week or more.

## The key
Every later version must be signed with the same upload key. It is not in this repository. Keep the file and its password in two safe places and give them to nobody. If it is lost, Google can reset it through the Play Console, which takes a few days.

## Building the bundle
`NAMMA_UPLOAD_KEY=… NAMMA_UPLOAD_PASSWORD=… tools/godot/bundle.sh namma.aab`. Raise `version/code` in `godot/export_presets.cfg` every time; the store refuses a number it has seen.

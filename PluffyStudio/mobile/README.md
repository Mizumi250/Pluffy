# Pluffy Mobile

A remote for Pluffy. The engine (`mizumi.js`) and your tatemonos stay on the laptop. This app starts commands there, streams their output, and edits files, over your network.

## 1. On the laptop

```
node mizumi.js bridge
```

It prints the addresses and a 6 digit PIN. The PIN works once and expires after 10 minutes. Options: `--port=7471`, `--host=0.0.0.0`, `--devices` (list paired phones), `--revoke=<id|all>`.

## 2. Run or build the app

Needs Node 26.15 or newer.

### Run during development

```
cd PluffyStudio/mobile
npm ci
npx expo start
```

Scan the QR code with Expo Go (its version must support SDK 58), or open the project in a development build. Source changes show up after reload.

### Create an installable Android APK

The `preview` profile in `eas.json` is configured for an internal APK:

```
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

When the cloud build finishes, open the build link on your phone and install the APK. Rebuild after source changes to include them in the installed app.

## 3. Connect

Enter the laptop address (for example `192.168.1.20:7471`) and the PIN. The phone and laptop must reach each other: same Wi-Fi, or a private network such as Tailscale. The link is plain HTTP, so do not expose the port to the internet.

## What it does

- Home: Hana. A round face with two eyes that blink, large on a fresh chat and small once you are talking, with her state written beside her (ready, thinking, responding). One conversation, like Studio's Home. The same Hana chat as the laptop, with the same approvals.
- Tasks: every command you start, live output with colors, stop, copy, rerun.
- Commands: the same cards as Pluffy Studio. Forms show the exact command that will run.
- Tatemonos: list, check, export (starts on Godot, Unity, Unreal or Extension for those tatemonos), screenshot, OpenAPI docs, and an editor with the same features as Studio's:
  - **Live problems** while you type: the engine's own linter (`vscode-extension/lib/scaffold.mjs`) runs on the laptop against the text on the phone, so unsaved mistakes show up at once.
  - **Quick fixes** for the same three problems Studio fixes: add the missing closing marker, set `auth: true`, rename a block to the suggested name.
  - **Block timeline**: a strip of the file's blocks, tap one to jump to it.
  - **Add block**: the same catalog, names, variants and validation as `mizumi block` and Studio's dialog, with a preview that warns if the block would add new problems.
  - **Backend picker** (Auto, php, ts, py, java, cs, go, rs): lint warns about blocks with no body for that backend.
  - **Auto-save** (off by default), **file tabs** for the other files in the folder, and a warning before unsaved edits are dropped.
  - **Live reload**: when the CLI, an AI, VS Code or Studio changes the open file, the phone reloads it (or asks first if you have unsaved edits). Saving still refuses to overwrite a newer laptop version without asking.
- Laptop: ping, system details, active stacks, push and pull the repo, paired phones, theme.
- Offline: the last menu stays visible, commands that need the laptop are disabled, and the app retries on its own.

## Not in the phone app

Hana's voice (the mic and spoken answers), her music player (it searches YouTube and plays audio on the laptop through a helper program), and her control of Studio's own screens, because those only exist inside the desktop window. Also the Phone and Extensions pages, which are laptop-only. Monaco's completions, hover docs, go to definition and folding, Extensions and .vsix, Engine update, and opening VS Code or CMD. (Chat and terminals are on the phone; terminals need Studio running with Phone on.) Guided commands that need a real terminal (`block`, `deps`, `publish`, `ai`, `review`, and plain `mizumi`) are marked laptop only.

## Design

Same look as the remodeled Studio: warm cream in light mode, neutral graphite in dark mode (no more plum), one coral accent, and Hana's face drawn in her own two colours for each mode. Startup and the pairing intro use a bright surface and static coral horizon motif, with the connection steps kept below the intro. Follows the Pluffy design rules: flat surfaces, 8px spacing, 44px touch targets, status shown as icon plus word, coral never the only carrier of meaning, no emoji icons, and no falling-petal animations. `npm run contrast` checks the color tokens against WCAG.

To use the Zen Maru Gothic display font, add it with `expo-font` and call `setDisplay('ZenMaruGothic-Bold')` from the theme context. Without it the app uses the system font.

## Chat, bottom tabs and the laptop twin

- Home is Hana's conversation, the same one as Pluffy Studio's Home. There is no chat list, as on the laptop: the Hana sheet (the Edit pill at the top) has Clear chat, which empties it and keeps the session, the switch that lets Hana edit tatemonos, and a shortcut to her server settings.
- The bottom tabs open Home, Tatemonos, Commands and Terminal. **More** contains New Tatemono, Tasks, Engine (laptop, repo and paired phones), Settings and the theme switch.
- Turn on Phone in Pluffy Studio (sidebar, Phone). While it is on, chats, approvals, terminals, saved files and the theme are shared live between Studio and the phone. Without Studio, `node mizumi.js bridge` still gives chat, commands and the editor, just without Studio's terminals.
- Hana is one endpoint, a Colab or local Ollama server, with no API keys. Settings has her server URL and model name, with Test and Save, the same as Studio's Engine page.
- Tests: `node scripts/run-phone-test.mjs` (pure logic) and `node scripts/run-phone-test.mjs --live` (real bridge, fake AI, approval answered from the phone). Both need esbuild.

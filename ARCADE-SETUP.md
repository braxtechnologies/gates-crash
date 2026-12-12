# Gates Crash: arcade cabinet setup

The PC inside (or next to) the cabinet is the game host. It runs a small local server and shows the game full screen.
**No internet is needed to play, spin the wheel, or use the staff menu.** Internet is only needed for "Get latest from GitHub".

## One-time setup on the PC (Windows)
1. Install **Google Chrome** (Edge also works).
2. Copy this whole folder to the PC, for example `C:\GatesCrash`.
3. Double-click **`setup-arcade.bat`**. It installs Node.js if it's missing (needs internet once, so do this before the show), asks whether to start the game automatically when Windows starts, then launches the game.
4. Press **Ctrl+Shift+F12** and create the staff PIN (4 to 12 digits). Each PC has its own PIN.
5. The wheel already has the show prizes. Adjust stock and chances in the staff menu if needed, then press **SAVE ALL SETTINGS**.

After that, `start-arcade.bat` starts everything, and `stop-arcade.bat` stops the server for maintenance. To leave kiosk mode press **Alt+F4**. The server runs in the background with no window, and restarts by itself within a few seconds if it ever stops. Its log is in `data\server-out.log` and `data\server-err.log`.

Linux/macOS: install Node.js 18+ and Chrome, then run `./start-arcade.sh`.

## Cabinet controls
The game reads both keyboard keys and game controllers, so it works with the usual arcade encoders:
- **Encoder in keyboard mode**: map the stick to A/D (left/right), W/S or arrows, and buttons to J (hit), I (smash), K (special), L (shield), U (grab), Space (jump), P (pause). Keys can be remapped in CONTROLS / REMAP.
- **Encoder in gamepad (XInput) mode**: works with no changes (A jump, X attack, Y smash, B special, LB grab, RT shield, Start).

## Cabinet screen
In kiosk mode (`?kiosk`, which start-arcade.bat uses) the game fills the whole screen. The page header, volume sliders, help text and mouse cursor are hidden. Wide screens show the fight edge to edge; 4:3 screens get bars above and below.

## Attract mode
When nobody touches the cabinet for 45 seconds on the title screen, a CPU demo match plays with "PRESS ANY BUTTON TO PLAY". Any button returns to the title screen. Change the delay (or set 0 to turn it off) in the staff menu under Game settings.

## The prize wheel
- A player who **beats the CPU** (not training, not watch mode) at or above the minimum difficulty gets one spin.
- The PC picks the prize, not the browser, and every spin is logged with a 6-character claim code.
- The ticket stays on screen so staff can check it. Type the code in **Tickets won** and press **MARK GIVEN OUT**.
- A prize at 0 stock leaves the wheel automatically. Download all tickets as CSV for reporting.

## The secret staff menu
- **From the cabinet, no keyboard needed:** on any menu screen (not during a fight), hold **PAUSE/Start for 5 seconds**. An on-screen PIN pad opens. Use the stick and A to enter the PIN. The quick menu can turn the prize wheel on or off, change difficulty and volume, mark tickets as given out and reload the game. It logs out by itself if left alone.
- On the PC: **Ctrl+Shift+F12**, or open `http://localhost:8080/admin`.
- From a phone or laptop on the same network: start the server with `node server/server.js --admin-lan` and open `http://<PC-IP>:8080/admin`. Only do this on a private network you control; the PIN is the only lock.
- Five wrong PINs lock the menu for 5 minutes.

## Emergency updates
- **Settings** (prizes, difficulty, volume, banner message) apply within 10 seconds, without restarting anything.
- **New game files**: zip the `dist` folder and upload it in the staff menu. The current version is backed up first, and the cabinet reloads after the current match.
- **From GitHub**: if this folder is a git clone and there is internet, press "Get latest from GitHub".
- **Something broke**: pick a backup under **Roll back** and restore it. The last 10 backups are kept.

## Where data lives
Everything is in the `data/` folder: `settings.json`, `tickets.json`, `admin.json` (hashed PIN), and `backups/`. Back up `data/tickets.json` at the end of each show day.

# Brax Run: arcade cabinet setup

Brax Run is the game this cabinet runs now: a three-minute side-scrolling run. The player picks one of six runners, then jumps, slides and dashes past six tech bosses while collecting Brax Coins. It replaces the Gates Crash fighting game; the folder, the launch scripts and the Windows startup shortcut keep the Gates Crash name.

The PC inside (or next to) the cabinet is the game host. It runs a small local server and shows the game full screen. The page is the game and nothing else: no header, no on-screen buttons, no control hints.
**No internet is needed to play or to use the staff menu.** Internet is only needed for "Get latest from GitHub".

## One-time setup on the PC (Windows)
1. Install **Google Chrome** (Edge also works).
2. Copy this whole folder to the PC, for example `C:\GatesCrash`.
3. Double-click **`setup-arcade.bat`**. It installs Node.js if it's missing (needs internet once, so do this before the show), asks whether to start the game automatically when Windows starts, then launches the game.
4. Press **Ctrl+Shift+F12** and create the staff PIN (4 to 12 digits). Each PC has its own PIN.

After that, `start-arcade.bat` starts everything, and `stop-arcade.bat` stops the server for maintenance. To leave kiosk mode press **Alt+F4**. The server runs in the background with no window, and restarts by itself within a few seconds if it ever stops. Its log is in `data\server-out.log` and `data\server-err.log`.

Linux/macOS: install Node.js 18+ and Chrome, then run `./start-arcade.sh`.

## Cabinet controls
The game needs three buttons: **jump**, **slide** and **dash**. It reads both keyboard keys and game controllers, so it works with the usual arcade encoders, and a cabinet wired for Gates Crash needs no rewiring:
- **Encoder in keyboard mode**: Space, W, ↑ or J jumps (press again in the air for a double jump). S, ↓, L or U slides. D, →, K or I dashes. P pauses.
- **Encoder in gamepad (XInput) mode**: A jumps, B or LB slides, X, Y or RB dashes, and the stick or D-pad does the same (up, down, right). Start pauses.
- **On the start screen**: stick or arrows to highlight a runner, A / J / Enter to choose, Start to run.

## How a run goes
- The player chooses a runner: Rob, Dominic, Linus, Phil, Edward or Richard.
- The run lasts three minutes on the clock. Each of the six bosses owns a stretch of the course and throws his own hazards. At the end of his stretch he stops for a showdown: he hurls things at the runner, and a dash at the right moment bats one back. Three hits knock him out for 15 bonus coins; after five throws he gets away. The clock waits during a showdown, so a whole game takes close to four minutes.
- There are no lives. A hit or a fall costs coins (Easy 5, Normal 7, Hard 12; half that for a throw that lands in a showdown) and slows the runner for a moment.
- 1,000 coins unlock the **Mystery gift**. Opening it on the result screen shows the champion's star. A run with no input ends far below that on every difficulty.
- **Scoring extras:** each coin is worth more the longer the runner goes without a hit (x2 after 30 coins in a row, x3 after 90). Close calls, special coins, the B-R-A-X letters, the runaway coin chest, a bonus room after a perfect stretch, the final showdown against all six and three goals per run all pay bonus coins.
- **Power-ups:** ghost mode, a coin magnet, double coins, a hover ride that saves one hit, and a super dash that charges from collected coins. Each runner has one perk, shown on the start screen.
- **After the run:** spin tokens collected on the way each pull the slot machine once for bonus coins, then the Mystery gift, then initials for a top-ten score.
- **Two players** take turns stretch by stretch when Players is set to 2 on the start screen. The higher total wins.

## Attract mode
When nobody touches the cabinet for 45 seconds on the start screen, the game plays itself like a screen saver: demo run after demo run, each with a random runner, under "DEMO · PRESS ANY BUTTON TO PLAY". The **Watch demo** button on the start screen starts it at once. Any button returns to the start screen. Change the delay (or set 0 to turn it off) in the staff menu under Game settings.

## High scores
The top ten scores and a ghost of the best run are kept in the cabinet's browser profile (`data/chrome-profile`), so they survive restarts. The demo shows the score to beat and the table. To clear them for a new show day, use **Clear high scores** in the staff quick menu.

## The secret staff menu
- **From the cabinet, no keyboard needed:** on the start screen (not during a run), hold **PAUSE/Start for 5 seconds**. An on-screen PIN pad opens. Use the stick and A to enter the PIN. The quick menu can change difficulty and volume, clear the high scores and reload the game. It logs out by itself if left alone.
- On the PC: **Ctrl+Shift+F12**, or open `http://localhost:8080/admin`.
- From a phone or laptop on the same network: start the server with `node server/server.js --admin-lan` and open `http://<PC-IP>:8080/admin`. Only do this on a private network you control; the PIN is the only lock.
- Five wrong PINs lock the menu for 5 minutes.

## Emergency updates
- **Settings** (difficulty, volume, banner message) apply within 10 seconds, without restarting anything.
- **New game files**: zip the `dist` folder and upload it in the staff menu. The current version is backed up first, and the cabinet reloads after the current run.
- **From GitHub**: if this folder is a git clone and there is internet, press "Get latest from GitHub".
- **Something broke**: pick a backup under **Roll back** and restore it. The last 10 backups are kept.

## Where data lives
Everything is in the `data/` folder: `settings.json`, `admin.json` (hashed PIN), and `backups/`. A `tickets.json` left there by the old prize wheel is no longer read and can be deleted.

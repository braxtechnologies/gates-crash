# Play the original N64 game with a keyboard on Windows

Download [Setup-N64.ps1](https://raw.githubusercontent.com/dominic8686/gates-crash/main/tools/n64/Setup-N64.ps1) to Downloads. Copy your own Japanese game ZIP or extracted N64 ROM to the other PC. Close RMG if it is already open.

Open PowerShell and run the following command.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\Downloads\Setup-N64.ps1"
```

The script installs [RMG v0.9.1 for Windows x64](https://github.com/Rosalie241/RMG/releases/tag/v0.9.1) in your local Programs folder and configures a virtual keyboard controller in N64 port 1. It looks in Downloads for the game archive. If it opens a file picker, choose your local copy. You can also cancel the picker to finish keyboard setup and open the game later from RMG. The game file is supplied separately by the player.

Click the game window. Press **Enter** at the title screen, then use **J** to choose **1P Mode** and **1P Game**. Move the character-selection hand with the **arrow keys** and press **J** over a fighter to place the token.

| Action | Key |
|---|---|
| Move | Arrow keys |
| Start | Enter |
| Attack or confirm | J |
| Special or back | K |
| Jump | Space |
| Grab | L |
| Shield | H |

If a previous Player 1 configuration was present, setup saves the original settings as `Config\mupen64plus.cfg.before-keyboard` inside the portable installation folder.

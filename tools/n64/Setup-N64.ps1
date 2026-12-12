# Windows PowerShell 5.1+ or PowerShell 7. Configures a portable RMG keyboard controller.
[CmdletBinding()]
param([string]$RomPath)
$ErrorActionPreference = 'Stop'
$install = Join-Path $env:LOCALAPPDATA 'Programs\RMG-Portable-v0.9.1'
$exe = Join-Path $install 'RMG.exe'
$cfg = Join-Path $install 'Config\mupen64plus.cfg'
if (Get-Process RMG -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }) {
    throw 'Close the running RMG window, confirm the exit, and run setup again.'
}
if (!(Test-Path -LiteralPath $exe)) {
    $zip = Join-Path ([IO.Path]::GetTempPath()) ('RMG-' + [guid]::NewGuid() + '.zip')
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $url = 'https://github.com/Rosalie241/RMG/releases/download/v0.9.1/RMG-Portable-Windows64-v0.9.1.zip'
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip
        if ((Get-FileHash -LiteralPath $zip).Hash -ne '5c81292e5c17ed40381cbe1aea1b6fd61d7ef6be4307857f6135cbd3bacd297d') {
            throw 'The downloaded emulator did not match the official release checksum.'
        }
        Expand-Archive -LiteralPath $zip -DestinationPath $install -Force
    } finally {
        if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip }
    }
}
$configDir = Split-Path -Parent $cfg
$null = New-Item -ItemType Directory -Force -Path $configDir
$config = if (Test-Path -LiteralPath $cfg) { [IO.File]::ReadAllText($cfg) } else { '' }
$section = "Rosalie's Mupen GUI - Input Plugin Profile 0"
# SDL scancodes expected by RMG-Input (the device type is keyboard, not automatic).
$bindings = [ordered]@{
    Start=@('Return',40); A=@('J',13); B=@('K',14)
    AnalogStickUp=@('Up',82); AnalogStickDown=@('Down',81)
    AnalogStickLeft=@('Left',80); AnalogStickRight=@('Right',79)
    CButtonUp=@('Space',44); CButtonLeft=@('U',24); CButtonDown=@('I',12); CButtonRight=@('O',18)
    ZTrigger=@('L',15); RightTrigger=@('H',11); LeftTrigger=@('G',10)
    DpadUp=@('W',26); DpadLeft=@('A',4); DpadDown=@('S',22); DpadRight=@('D',7)
}
$profile = @("[$section]",'PluggedIn = True','DeviceType = 3','DeviceName = "Keyboard"',
    'Deadzone = 0','Sensitivity = 100','Pak = 0','UseProfile = ""')
foreach ($key in $bindings.Keys) {
    $name,$scan = $bindings[$key]
    $profile += "${key}_Name = `"$name`"", "${key}_InputType = `"-1`"",
                "${key}_Data = `"$scan`"", "${key}_ExtraData = `"0`""
}
$pattern = '(?ms)^\[' + [regex]::Escape($section) + '\][^\n]*\n.*?(?=^\[|\z)'
$config = [regex]::Replace($config,$pattern,'').TrimEnd() + "`r`n`r`n" + ($profile -join "`r`n") + "`r`n"
# A saved game-specific mapping takes precedence over port 1 for this Japanese release.
$gameSection = [regex]::Escape($section + ' Game 66DB457B130D31A286A23D6E4DD9726E')
$config = [regex]::Replace($config,"(?ims)^(\[$gameSection\][^\n]*\n)(.*?)(?=^\[|\z)",{
    param($match)
    $match.Groups[1].Value + "UseGameProfile = False`r`n" + ($match.Groups[2].Value -replace '(?im)^UseGameProfile\s*=.*\r?\n?','')
})
if (Test-Path -LiteralPath $cfg) {
    $backup = "$cfg.before-keyboard"
    if (!(Test-Path -LiteralPath $backup)) { Copy-Item -LiteralPath $cfg -Destination $backup }
}
[IO.File]::WriteAllText($cfg,$config,(New-Object Text.UTF8Encoding($false)))
Write-Host 'Player 1 keyboard ready. Arrows move, Enter starts, J attacks, K uses specials, Space jumps.'
if (!$RomPath) {
    $downloads = Join-Path $env:USERPROFILE 'Downloads'
    $RomPath = Get-ChildItem -LiteralPath $downloads -File -ErrorAction SilentlyContinue |
        Where-Object { $_.BaseName -eq 'Nintendo All-Star! Dairantou Smash Brothers (Japan)' -and $_.Extension -in '.z64','.zip' } |
        Select-Object -First 1 -ExpandProperty FullName
}
if (!$RomPath) {
    Add-Type -AssemblyName System.Windows.Forms
    $picker = New-Object Windows.Forms.OpenFileDialog
    $picker.Title = 'Select your own N64 game or ZIP (Cancel to finish setup without a game)'
    $picker.Filter = 'N64 games|*.z64;*.n64;*.v64;*.zip'
    try { if ($picker.ShowDialog() -eq 'OK') { $RomPath = $picker.FileName } }
    finally { $picker.Dispose() }
}
if ($RomPath) {
    $game = (Get-Item -LiteralPath $RomPath).FullName
    Start-Process -FilePath $exe -WorkingDirectory $install -ArgumentList ('"' + $game + '"')
}

"""Adds the "Claude Hacker" profile to Windows Terminal, and a `hacker` command.

    python setup.py                   install
    python setup.py --start D:\\Code   install, and open in that folder from Win+R
    python setup.py --undo            take it all back
"""
import argparse, json, os, shutil, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
HOME = Path.home()
NAME = "Claude Hacker"
GUID = "{3c8e51b7-94d2-4f6a-a0c3-4841434b4552}"
THEME = HOME / ".claude/themes/hacker.json"
RUN = HOME / ".local/bin/hacker.cmd"
SCHEME = dict(name=NAME, background="#020804", foreground="#8CFFA8", cursorColor="#35F06A", selectionBackground="#1B7A3A",
    black="#020804", red="#FF5F56", green="#2BE066", yellow="#D9F24B", blue="#22C7A0", purple="#7DF0B0", cyan="#4DF5D0", white="#A9E8B8",
    brightBlack="#4F9A66", brightRed="#FF8A80", brightGreen="#7CFF9E", brightYellow="#EEFF8A", brightBlue="#5FF0CB", brightPurple="#B0FFD2", brightCyan="#9CFFE8", brightWhite="#E4FFEA")

args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument("--start", type=Path, default=HOME, help="folder that Win+R and the terminal's menu open")
args.add_argument("--undo", action="store_true")
args = args.parse_args()

# Look at everything first, so that a problem stops this before anything has changed.
if os.name != "nt":
    sys.exit("This theme needs Windows Terminal, so it only works on Windows.")
local = Path(os.environ["LOCALAPPDATA"])
places = [local / "Packages/Microsoft.WindowsTerminal_8wekyb3d8bbwe/LocalState/settings.json",
          local / "Microsoft/Windows Terminal/settings.json"]
settings = next((p for p in places if p.exists()), None)
if settings is None:
    sys.exit("Windows Terminal's settings were not found. Install it from the Microsoft Store, open it once, then try again.")
try:
    data = json.loads(settings.read_text(encoding="utf-8-sig"))
    profiles = data["profiles"]["list"]
except (ValueError, KeyError, TypeError):
    sys.exit(f"Could not read {settings}. If it has // comments, take them out and try again. Nothing changed.")
claude = shutil.which("claude")
if not args.undo and claude is None:
    sys.exit("The claude command was not found. Install Claude Code first. Nothing changed.")
if not args.undo and not args.start.is_dir():
    sys.exit(f"There is no folder {args.start}. Nothing changed.")
if RUN.exists() and "claude-hacker" not in RUN.read_text(encoding="utf-8", errors="replace"):
    sys.exit(f"{RUN} belongs to something else. Nothing changed.")

backup = HERE / "backup"
backup.mkdir(exist_ok=True)
shutil.copy2(settings, backup / f"settings-{time.strftime('%Y%m%d-%H%M%S')}.json")

profiles[:] = [p for p in profiles if p.get("guid") != GUID]
schemes = data.setdefault("schemes", [])
schemes[:] = [s for s in schemes if s.get("name") != NAME]
if not args.undo:
    start = str(args.start.resolve())
    command = f'"{claude}" --settings "{HERE / "claude-settings.json"}" --plugin-dir "{HERE / "mod"}"'
    if not claude.lower().endswith(".exe"):
        command = f'cmd.exe /c "{command}"'
    schemes.append(SCHEME)
    profiles.append({
        "guid": GUID,
        "name": NAME,
        "commandline": command,
        "startingDirectory": start,
        "backgroundImage": str(HERE / "rain.gif"),
        "backgroundImageOpacity": 0.3,
        "backgroundImageStretchMode": "uniformToFill",
        "colorScheme": NAME,
        "experimental.pixelShaderPath": str(HERE / "glitch.hlsl"),
        "cursorShape": "filledBox",
        "suppressApplicationTitle": True,
        "tabTitle": NAME,
    })
new = settings.with_name("settings.json.hacker-new")
new.write_text(json.dumps(data, indent=4, ensure_ascii=False) + "\n", encoding="utf-8")
os.replace(new, settings)

if args.undo:
    THEME.unlink(missing_ok=True)
    RUN.unlink(missing_ok=True)
    print("Removed. Your other terminal profiles are as they were.")
    sys.exit()

THEME.parent.mkdir(parents=True, exist_ok=True)
shutil.copy2(HERE / "theme.json", THEME)
RUN.parent.mkdir(parents=True, exist_ok=True)
RUN.write_text(f"""@echo off
rem claude-hacker: opens Claude in a tab of its own with the hacker look
set "HERE=%CD%"
if /i "%HERE%"=="%USERPROFILE%" set "HERE={start}"
start "" wt.exe -w 0 new-tab -p "{GUID}" -d "%HERE%\\."
""", encoding="utf-8", newline="\r\n")
print(f'Installed. Keep this folder where it is: {HERE}')
print(f'Open it from the arrow menu in Windows Terminal: "{NAME}".')
if str(RUN.parent).lower() in [p.rstrip("\\").lower() for p in os.environ["PATH"].split(";")]:
    print("Or type hacker in Win+R, PowerShell or cmd.")
else:
    print(f"To type hacker anywhere, add {RUN.parent} to your PATH.")

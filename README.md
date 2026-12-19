# lvOSK

<p align="center">
  <img src="img/screenshot1.png" alt="lvOSK keyboard" width="720">
</p>

<p align="center">
  <a href="https://github.com/lvddr/lvOSK/releases/latest"><img src="https://img.shields.io/github/v/release/lvddr/lvOSK?style=flat-square" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/GNOME%20Shell-50--51-73ba25?style=flat-square&logo=gnome" alt="GNOME Shell 50–51">
  <img src="https://img.shields.io/badge/Session-Wayland-449fbe?style=flat-square" alt="Wayland only">
  <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT license">
</p>

A Windows 11-style on-screen keyboard for GNOME Shell on Wayland. It appears
automatically when a text field is focused in tablet mode — just like GNOME's
built-in keyboard — and stays out of the way the rest of the time.

## Contents

- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Usage](#usage)
- [Settings](#settings)
- [Development](#development)
- [License](#license)

## Features

- Opens on text focus using GNOME's own OSK activation rules
- Windows 11-inspired layout with compact, default, and large key sizes
- System keymap aware: shows language-specific alternate characters
- Optional numpad, emoji panel, and input-source switching
- Follows the system light/dark theme
- Short iPhone-style key click sound (can be turned off)

## Requirements

- GNOME Shell 50 or 51
- Wayland session
- Touchscreen for automatic tablet-mode activation (a mouse works too)

> [!NOTE]
> lvOSK follows GNOME's enablement rule: it activates in tablet/touch mode, or
> when **Settings → Accessibility → Screen Keyboard** is on. Clicking a text
> field with a mouse in normal laptop mode intentionally does nothing.

## Installation

### From source

```bash
git clone git@github.com:lvddr/lvOSK.git
cd lvOSK
./install.sh
gnome-extensions enable win11-osk@local
```

### From a release

Download the source archive from the
[latest release](https://github.com/lvddr/lvOSK/releases/latest), extract it,
then run:

```bash
cd lvOSK-*
./install.sh
gnome-extensions enable win11-osk@local
```

Log out and back in (or restart GNOME Shell) if the extension is not discovered
yet.

## Usage

- **Settings:** gear icon on the keyboard header (`Key click sound` turns the
  sound on/off)
- **Numeric keypad:** `Keypad` button on the header
- **Input source:** language button on the header
- **Close:** `×` button on the header

No pill or launcher button is needed — focus a text field while the OSK is
active and the keyboard slides in.

## Settings

Settings live in `~/.config/lvosk/settings.json`:

```json
{
  "keySize": "compact",
  "sound": true,
  "autoShow": true,
  "numpadByDefault": false
}
```

| Option | Default | Description |
| --- | --- | --- |
| `keySize` | `compact` | `compact`, `default`, or `large` |
| `sound` | `true` | Play an iPhone-style click on keypress |
| `autoShow` | `true` | Open automatically on text focus |
| `numpadByDefault` | `false` | Show the numpad whenever the keyboard opens |

`autoShow` is an extra on/off switch for automatic pop-up; it does not override
GNOME's tablet-mode/accessibility enablement rule.

## Development

Source files live in `src/`. The build bundles them into `main.js`.

```bash
./build.sh          # bundle src/* into main.js
./install.sh        # copy runtime files to the extension directory

# hot reload after a change
gnome-extensions disable win11-osk@local
gnome-extensions enable win11-osk@local
```

## License

MIT

# GNOME Screen Timeout Control

A compact GNOME Shell Quick Settings menu for controlling screen inactivity.

## What it does

- Turns the screen off after 15 minutes, 30 minutes, 45 minutes, 1 hour, or up to 24 hours.
- Lets you add or subtract 15 minutes or 1 hour.
- Offers preset times for 2, 3, 4, 6, 12, 18, and 24 hours.
- Supports **Screen only**, **Screen and lock**, and **Hibernate** actions.
- Detects the active system language and uses Spanish or English.
- Keeps the menu synchronized with GNOME Settings and `gsettings`.

## Requirements

- GNOME Shell 45 through 51
- A GNOME desktop session
- Hibernate support from your Linux distribution if you select **Hibernate**

## Install

### GNOME Extensions

The release package is named:

```text
screen-timeout@zorin.local.shell-extension.zip
```

1. Download the package from Releases.
2. Open GNOME Extensions or Extension Manager.
3. Install the ZIP package.
4. Enable **Screen Timeout Control**.
5. Open Quick Settings to find the control.

You can also install it manually:

```bash
gnome-extensions install --force screen-timeout@zorin.local.shell-extension.zip
```

Restart the GNOME session after installation.

### Install from source

From the repository directory:

```bash
chmod +x install.sh
./install.sh
```

The script copies the extension to:

```text
~/.local/share/gnome-shell/extensions/screen-timeout@zorin.local/
```

It also creates the ZIP package in the repository directory.

## Test on this computer

Enable or disable it from the terminal:

```bash
gnome-extensions enable screen-timeout@zorin.local
gnome-extensions disable screen-timeout@zorin.local
gnome-extensions info screen-timeout@zorin.local
```

## GNOME settings used

The extension includes a valid extension-owned GSettings schema for its UI preferences. It reads and updates these existing GNOME system settings:

- `org.gnome.desktop.session idle-delay`
- `org.gnome.desktop.screensaver lock-enabled`
- `org.gnome.settings-daemon.plugins.power sleep-inactive-ac-timeout`
- `org.gnome.settings-daemon.plugins.power sleep-inactive-ac-type`
- `org.gnome.settings-daemon.plugins.power sleep-inactive-battery-timeout`
- `org.gnome.settings-daemon.plugins.power sleep-inactive-battery-type`

The extension schema is:

- `org.gnome.shell.extensions.screen-timeout`
- `/org/gnome/shell/extensions/screen-timeout/`

## Package

The included ZIP contains only `metadata.json` and `extension.js`.

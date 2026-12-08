# Push2Talk for GNOME Shell

This GNOME Shell 50 and 51 extension adds a Quick Settings toggle for the [upstream Push2Talk helper](https://github.com/cyrinux/push2talk). It runs the helper with `Alt_L` (left Alt) as the push-to-talk key.

## Install the extension

From this directory, package and install the extension with `gnome-extensions`.

```sh
gnome-extensions pack --podir=po --extra-source=binary.js --extra-source=inputAccess.js --extra-source=installer.js
gnome-extensions install push2talk@randomei.example.com.shell-extension.zip
```

Enable Push2Talk in the Extensions app. If it does not appear after installation, log out and back in.

Push2Talk follows the GNOME display language. The interface is available in English, Simplified Chinese, Hindi, Spanish, Arabic, French, Bengali, and Russian. To use the translations when running the extension directly from this directory, compile the catalogs with GNU gettext.

```sh
for catalog in po/*.po; do
    language=${catalog##*/}
    language=${language%.po}
    mkdir -p "locale/$language/LC_MESSAGES"
    msgfmt --check -o "locale/$language/LC_MESSAGES/push2talk@randomei.example.com.mo" "$catalog"
done
```

## Install or update the helper

1. Open Push2Talk preferences in the Extensions app or run `gnome-extensions prefs push2talk@randomei.example.com`.
2. Select **Install**. Review the linked repository in the confirmation dialog, then select **Trust and Install** only if you trust it and its maintainers. Upstream publishes Linux builds for `x86_64` and `aarch64`.
3. Turn on **Push to Talk** in Quick Settings. If the helper is missing, the toggle turns back off and the notification offers **Open Preferences**.

To update, open preferences and choose **Check for Updates**, then **Install Update** if a new release is available. Confirm that you trust the repository again before downloading the update. If Push2Talk is running, turn it off and back on to use the new build. Quick Settings can start and stop an installed helper offline.

The executable path is `$XDG_DATA_HOME/push2talk@randomei.example.com/bin/push2talk`. The default is `~/.local/share/push2talk@randomei.example.com/bin/push2talk`. This path points to a versioned executable in the same directory. The installer checks the downloaded size and GitHub's SHA-256 digest when available, then switches the executable path to the completed download. The data directory is per user and survives extension upgrades.

## Keyboard access

Open **Keyboard Input** in Push2Talk preferences to check whether the current session is in the `input` or `plugdev` group. If your account already has the membership, log out and back in to apply it. If both groups are missing, preferences shows setup steps for your distribution.

If the hotkey fails, use `ls -l /dev/input/event*` to check which group can read your keyboard device. Most distributions use `input`, and some configurations use `plugdev`. Membership can give programs running as your user access to raw keyboard events. See the [upstream prerequisites](https://github.com/cyrinux/push2talk#%EF%B8%8F-prerequisites) and [Fedora Atomic group troubleshooting](https://github.com/fedora-silverblue/silverblue-docs/blob/master/modules/ROOT/pages/troubleshooting.adoc#unable-to-add-user-to-group) if needed.

## Easy Effects

The upstream Push2Talk helper skips Easy Effects virtual sources. Keep your hardware microphone as the system default for Easy Effects. In apps that should receive the processed microphone signal, select **Easy Effects Source**. [Push2Talk behavior](https://github.com/cyrinux/push2talk#readme) · [Easy Effects setup](https://github.com/wwmm/easyeffects#warning)

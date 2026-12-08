# Push2Talk for GNOME Shell

This GNOME Shell 50 and 51 extension adds a Quick Settings toggle for the [upstream Push2Talk helper](https://github.com/cyrinux/push2talk). It runs the helper with `Alt_L` (left Alt) as the push-to-talk key.

## Install the extension

From this directory, package and install the extension with `gnome-extensions`.

```sh
gnome-extensions pack --extra-source=binary.js --extra-source=installer.js
gnome-extensions install push2talk@randomei.example.com.shell-extension.zip
```

Enable Push2Talk in the Extensions app. If it does not appear after installation, log out and back in.

## Install or update the helper

1. Open Push2Talk preferences in the Extensions app or run `gnome-extensions prefs push2talk@randomei.example.com`.
2. Select **Install**. Review the linked repository in the confirmation dialog, then select **Trust and Install** only if you trust it and its maintainers. Upstream publishes Linux builds for `x86_64` and `aarch64`.
3. Turn on **Push to Talk** in Quick Settings. If the helper is missing, the toggle turns back off and the notification offers **Open Preferences**.

To update, open preferences and choose **Check for Updates**, then **Install Update** if a new release is available. Confirm that you trust the repository again before downloading the update. If Push2Talk is running, turn it off and back on to use the new build. Quick Settings can start and stop an installed helper offline.

The executable path is `$XDG_DATA_HOME/push2talk@randomei.example.com/bin/push2talk`. The default is `~/.local/share/push2talk@randomei.example.com/bin/push2talk`. This path points to a versioned executable in the same directory. The installer checks the downloaded size and GitHub's SHA-256 digest when available, then switches the executable path to the completed download. The data directory is per user and survives extension upgrades.

The helper may need access to input devices on your distribution. See the [upstream prerequisites](https://github.com/cyrinux/push2talk#%EF%B8%8F-prerequisites) if the helper cannot read the hotkey.

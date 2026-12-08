import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import { QuickToggle, SystemIndicator } from 'resource:///org/gnome/shell/ui/quickSettings.js';

import { getBinaryPath, isExecutable } from './binary.js';

// The "Pill" that appears in Quick Settings
const Push2TalkToggle = GObject.registerClass(
    class Push2TalkToggle extends QuickToggle {
        _init(extension) {
            super._init({
                title: extension.gettext('Push to Talk'),
                iconName: 'audio-input-microphone-symbolic',
                toggleMode: true,
            });
            this._extension = extension;
            this._binaryPath = getBinaryPath(extension.uuid);
            this._subprocess = null;

            // Listen for the pill being toggled on/off
            this.connect('notify::checked', () => {
                if (this.checked) {
                    this._startProcess();
                } else {
                    this._stopProcess();
                }
            });
        }

        _startProcess() {
            if (this._subprocess)
                return;

            if (!isExecutable(this._binaryPath)) {
                this.checked = false;
                this._extension._notifyMissingBinary();
                return;
            }

            try {
                const launcher = new Gio.SubprocessLauncher({flags: Gio.SubprocessFlags.NONE});
                launcher.setenv('PUSH2TALK_KEYBIND', 'Alt_L', true);
                this._subprocess = launcher.spawnv([this._binaryPath]);

                // Listen for unexpected exits to untoggle the pill automatically
                this._subprocess.wait_async(null, (proc, res) => {
                    try {
                        proc.wait_finish(res);
                    } catch (e) {
                        console.error('Push2Talk process error:', e);
                    }
                    // Stop or disable may have cleared or replaced this process.
                    if (proc !== this._subprocess)
                        return;

                    this._subprocess = null;
                    if (this.checked) {
                        this.checked = false;
                    }
                });
            } catch (e) {
                console.error('Failed to start Push2Talk:', e);
                this.checked = false;
            }
        }

        _stopProcess() {
            const subprocess = this._subprocess;
            if (!subprocess)
                return;

            this._subprocess = null;
            try {
                subprocess.force_exit();
            } catch (e) {
                console.error('Error stopping Push2Talk:', e);
            }
        }
    }
);

// The indicator wrapper required to inject into Quick Settings
const Push2TalkIndicator = GObject.registerClass(
    class Push2TalkIndicator extends SystemIndicator {
        _init(extension) {
            super._init();
            
            // Hide the actual top-bar icon so we ONLY show the menu pill
            this.hide(); 

            this._toggle = new Push2TalkToggle(extension);
            this.quickSettingsItems.push(this._toggle);
        }

        destroy() {
            // Ensure process stops when the extension is disabled/destroyed
            this._toggle._stopProcess();
            this._toggle.destroy();
            super.destroy();
        }
    }
);

export default class Push2TalkExtension extends Extension {
    enable() {
        this._indicator = new Push2TalkIndicator(this);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
    }

    disable() {
        this._missingBinaryNotification?.destroy();
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
    }

    _notifyMissingBinary() {
        this._missingBinaryNotification?.destroy();
        const source = MessageTray.getSystemSource();
        const notification = new MessageTray.Notification({
            source,
            title: this.gettext('Push2Talk is not installed'),
            body: this.gettext('Install the helper in Push2Talk preferences.'),
        });
        this._missingBinaryNotification = notification;
        notification.connect('destroy', () => {
            this._missingBinaryNotification = null;
        });
        notification.addAction(this.gettext('Open Preferences'), () => this.openPreferences());
        source.addNotification(notification);
    }
}

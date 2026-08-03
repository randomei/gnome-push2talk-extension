import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import { QuickToggle, SystemIndicator } from 'resource:///org/gnome/shell/ui/quickSettings.js';

// The "Pill" that appears in Quick Settings
const Push2TalkToggle = GObject.registerClass(
    class Push2TalkToggle extends QuickToggle {
        _init() {
            super._init({
                title: 'Push to Talk',
                iconName: 'audio-input-microphone-symbolic',
                toggleMode: true,
            });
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
            if (this._subprocess) return;

            try {
                // Launch the cargo binary using env to pass the variable
                this._subprocess = Gio.Subprocess.new(
                    ['/usr/bin/env', 'PUSH2TALK_KEYBIND=Alt_L', '/home/randomei/.cargo/bin/push2talk'],
                    Gio.SubprocessFlags.NONE
                );

                // Listen for unexpected exits to untoggle the pill automatically
                this._subprocess.wait_async(null, (proc, res) => {
                    try {
                        proc.wait_finish(res);
                    } catch (e) {
                        console.error('Push2Talk process error:', e);
                    }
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
            if (this._subprocess) {
                try {
                    // Send SIGKILL to stop it immediately when disabled
                    this._subprocess.force_exit();
                } catch (e) {
                    console.error('Error stopping Push2Talk:', e);
                }
                this._subprocess = null;
            }
        }
    }
);

// The indicator wrapper required to inject into Quick Settings
const Push2TalkIndicator = GObject.registerClass(
    class Push2TalkIndicator extends SystemIndicator {
        _init() {
            super._init();
            
            // Hide the actual top-bar icon so we ONLY show the menu pill
            this.hide(); 

            this._toggle = new Push2TalkToggle();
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
        this._indicator = new Push2TalkIndicator();
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
    }

    disable() {
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
    }
}

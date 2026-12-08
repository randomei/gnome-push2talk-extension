import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { getBinaryPath, isExecutable } from './binary.js';
import { getInstalledVersion, getLatestRelease, installRelease, REPOSITORY_URL } from './installer.js';

Gio._promisify(Adw.AlertDialog.prototype, 'choose');

export default class Push2TalkPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const path = getBinaryPath(this.uuid);
        const cancellable = new Gio.Cancellable();
        let pendingUpdate = null;

        window.connect('close-request', () => {
            cancellable.cancel();
            return false;
        });

        const page = new Adw.PreferencesPage({title: 'Push2Talk'});
        const group = new Adw.PreferencesGroup({title: 'Helper'});
        const row = new Adw.ActionRow({title: 'Push2Talk binary', use_markup: false});
        const button = new Gtk.Button({valign: Gtk.Align.CENTER});
        row.add_suffix(button);
        group.add(row);
        page.add(group);
        window.add(page);

        const showStatus = (message = '') => {
            const installed = isExecutable(path);
            const version = getInstalledVersion(path);
            let status = 'Not installed';
            if (installed)
                status = version ? `Version ${version} installed` : 'Installed (version unknown)';

            row.subtitle = message ? `${status}\n${message}` : status;
            if (pendingUpdate)
                button.label = 'Install Update';
            else
                button.label = installed ? 'Check for Updates' : 'Install';
        };

        button.connect('clicked', async () => {
            button.sensitive = false;
            try {
                let release = pendingUpdate;
                if (!release) {
                    showStatus('Checking GitHub for the latest release…');
                    release = await getLatestRelease(cancellable);
                    if (cancellable.is_cancelled())
                        return;

                    if (isExecutable(path)) {
                        if (getInstalledVersion(path) === release.version) {
                            showStatus('You have the latest release.');
                        } else {
                            pendingUpdate = release;
                            showStatus(`Version ${release.version} is available.`);
                        }
                        return;
                    }
                }

                showStatus(`Version ${release.version} is available.`);
                const confirmation = new Adw.AlertDialog({
                    heading: 'Do you trust this GitHub repository?',
                    body: `Only install this binary if you trust <a href="${REPOSITORY_URL}">cyrinux/push2talk</a> and its maintainers. ` +
                        'The binary will run with your user permissions.',
                    body_use_markup: true,
                    default_response: 'cancel',
                    close_response: 'cancel',
                });
                confirmation.add_response('cancel', 'Cancel');
                confirmation.add_response('install', 'Trust and Install');
                const response = await confirmation.choose(window, cancellable);
                if (response !== 'install' || cancellable.is_cancelled())
                    return;

                showStatus(`Downloading version ${release.version}…`);
                await installRelease(path, release, cancellable);
                if (!cancellable.is_cancelled()) {
                    pendingUpdate = null;
                    showStatus('Turn Push2Talk on in Quick Settings to use this build.');
                }
            } catch (error) {
                if (!cancellable.is_cancelled())
                    showStatus(error.message);
            } finally {
                if (!cancellable.is_cancelled())
                    button.sensitive = true;
            }
        });

        showStatus();
    }
}

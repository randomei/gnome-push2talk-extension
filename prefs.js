import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { getBinaryPath, isExecutable } from './binary.js';
import { checkInputGroups, getInputGroupSetup } from './inputAccess.js';
import { getInstalledVersion, getLatestRelease, installRelease, REPOSITORY_URL } from './installer.js';

Gio._promisify(Adw.AlertDialog.prototype, 'choose');

export default class Push2TalkPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const _ = this.gettext.bind(this);
        const path = getBinaryPath(this.uuid);
        const cancellable = new Gio.Cancellable();
        let pendingUpdate = null;

        window.connect('close-request', () => {
            cancellable.cancel();
            return false;
        });

        const page = new Adw.PreferencesPage({title: 'Push2Talk'});
        const group = new Adw.PreferencesGroup({title: _('Helper')});
        const row = new Adw.ActionRow({title: _('Push2Talk binary'), use_markup: false});
        const button = new Gtk.Button({valign: Gtk.Align.CENTER});
        row.add_suffix(button);
        group.add(row);
        page.add(group);

        const keyboardGroup = new Adw.PreferencesGroup({title: _('Keyboard Input')});
        const groupStatus = new Adw.ActionRow({
            title: _('Input group membership'),
            subtitle: _('Checking group membership…'),
            use_markup: false,
        });
        const groupSetup = new Gtk.Label({wrap: true, selectable: true, visible: false, xalign: 0});
        keyboardGroup.add(groupStatus);
        keyboardGroup.add(groupSetup);
        page.add(keyboardGroup);

        const audioGroup = new Adw.PreferencesGroup({title: _('Audio')});
        audioGroup.add(new Adw.ActionRow({
            title: 'Easy Effects',
            subtitle: _('Push2Talk skips the Easy Effects virtual source. Keep your hardware microphone ' +
                'as the system default and select Easy Effects Source in apps that need processed audio.'),
        }));
        page.add(audioGroup);
        window.add(page);

        checkInputGroups(cancellable).then(({groups, active}) => {
            if (cancellable.is_cancelled())
                return;

            if (groups.length === 0) {
                groupStatus.subtitle = _('Your account belongs to neither the input nor the plugdev group.');
                groupSetup.label = [
                    _('If Push2Talk cannot read your hotkey, check which group can read your keyboard device. ' +
                        'Use plugdev in place of input if your device is configured for plugdev.'),
                    getInputGroupSetup(),
                    _('Log out and back in after changing your group membership.'),
                ].join('\n\n');
                groupSetup.visible = true;
                return;
            }

            const groupList = groups.join(', ');
            groupStatus.subtitle = active
                ? _('Active input groups (%s)').format(groupList)
                : _('Your account is already in %s. Log out and back in to apply the membership.').format(groupList);
        }).catch(error => {
            if (cancellable.is_cancelled())
                return;

            console.warn(`Push2Talk could not check input groups: ${error.message}`);
            groupStatus.subtitle = _('Could not check your groups. Run id -Gn in a terminal to check them.');
        });

        const showStatus = (message = '') => {
            const installed = isExecutable(path);
            const version = getInstalledVersion(path);
            let status = _('Not installed');
            if (installed)
                status = version ? _('Version %s installed').format(version) : _('Installed (version unknown)');

            row.subtitle = message ? `${status}\n${message}` : status;
            if (pendingUpdate)
                button.label = _('Install Update');
            else
                button.label = installed ? _('Check for Updates') : _('Install');
        };

        button.connect('clicked', async () => {
            button.sensitive = false;
            try {
                let release = pendingUpdate;
                if (!release) {
                    showStatus(_('Checking GitHub for the latest release…'));
                    release = await getLatestRelease(cancellable);
                    if (cancellable.is_cancelled())
                        return;

                    if (isExecutable(path)) {
                        if (getInstalledVersion(path) === release.version) {
                            showStatus(_('You have the latest release.'));
                        } else {
                            pendingUpdate = release;
                            showStatus(_('Version %s is available.').format(release.version));
                        }
                        return;
                    }
                }

                showStatus(_('Version %s is available.').format(release.version));
                const confirmation = new Adw.AlertDialog({
                    heading: _('Do you trust this GitHub repository?'),
                    body: _('Only install this binary if you trust <a href="%s">cyrinux/push2talk</a> and its maintainers. ' +
                        'The binary will run with your user permissions.').format(REPOSITORY_URL),
                    body_use_markup: true,
                    default_response: 'cancel',
                    close_response: 'cancel',
                });
                confirmation.add_response('cancel', _('Cancel'));
                confirmation.add_response('install', _('Trust and Install'));
                const response = await confirmation.choose(window, cancellable);
                if (response !== 'install' || cancellable.is_cancelled())
                    return;

                showStatus(_('Downloading version %s…').format(release.version));
                await installRelease(path, release, cancellable);
                if (!cancellable.is_cancelled()) {
                    pendingUpdate = null;
                    showStatus(_('Turn Push2Talk on in Quick Settings to use this build.'));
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

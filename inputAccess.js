import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { domain } from 'gettext';

Gio._promisify(Gio.Subprocess.prototype, 'communicate_utf8_async');

const inputGroups = ['input', 'plugdev'];
const {gettext: _} = domain('push2talk@randomei.example.com');

async function readInputGroups(user, cancellable) {
    const argv = ['id', '-Gn'];
    if (user)
        argv.push('--', user);

    const flags = Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE;
    const process = Gio.Subprocess.new(argv, flags);
    const [stdout] = await process.communicate_utf8_async(null, cancellable);
    if (!process.get_successful())
        throw new Error('Could not read group membership.');

    const groups = stdout.trim().split(/\s+/);
    return inputGroups.filter(group => groups.includes(group));
}

export async function checkInputGroups(cancellable) {
    // With no username, id reports the groups inherited by this process.
    const activeGroups = await readInputGroups(null, cancellable);
    if (activeGroups.length > 0)
        return {groups: activeGroups, active: true};

    const configuredGroups = await readInputGroups(GLib.get_user_name(), cancellable);
    return {groups: configuredGroups, active: false};
}

export function getInputGroupSetup() {
    const distribution = GLib.get_os_info('ID');
    const related = (GLib.get_os_info('ID_LIKE') ?? '').split(/\s+/);
    const family = new Set([distribution, ...related]);
    const name = GLib.get_os_info('PRETTY_NAME') ?? _('this distribution');
    const user = GLib.shell_quote(GLib.get_user_name());

    if (family.has('nixos')) {
        const instruction = _('In your NixOS configuration, add “input” to your user’s extraGroups and preserve the existing groups. Then run the following command.');
        return `${instruction}\n\nsudo nixos-rebuild switch`;
    }

    if (family.has('alpine'))
        return `${_('On %s, run this command from a root shell.').format(name)}\n\naddgroup ${user} input`;

    if (family.has('debian') || family.has('ubuntu'))
        return `${_('Run this command on %s.').format(name)}\n\nsudo adduser ${user} input`;

    const usermodFamilies = ['arch', 'fedora', 'rhel', 'suse', 'opensuse'];
    if (usermodFamilies.some(id => family.has(id)))
        return `${_('Run this command on %s.').format(name)}\n\nsudo usermod -aG input ${user}`;

    const instruction = _('On %s, check which group owns your keyboard device.').format(name);
    const nextStep = _('Use your distribution’s user management tools to add your account to the group with read access.');
    return `${instruction}\n\nls -l /dev/input/event*\n\n${nextStep}`;
}

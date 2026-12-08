import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';
import { domain } from 'gettext';

import { isExecutable } from './binary.js';

const repository = 'cyrinux/push2talk';
const {gettext: _} = domain('push2talk@randomei.example.com');
export const REPOSITORY_URL = `https://github.com/${repository}`;
const versionPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const assetNames = new Map([
    ['x86_64', 'push2talk-x86_64-linux'],
    ['aarch64', 'push2talk-aarch64-linux'],
]);

Gio._promisify(Gio.Subprocess.prototype, 'communicate_utf8_async');
Gio._promisify(Gio.File.prototype, 'replace_contents_bytes_async', 'replace_contents_finish');
Gio._promisify(Soup.Session.prototype, 'send_and_read_async');

async function fetchGitHub(url, accept, cancellable) {
    const session = new Soup.Session({user_agent: 'Push2Talk-GNOME-Shell', timeout: 30});
    const message = Soup.Message.new('GET', url);
    message.get_request_headers().append('Accept', accept);
    const bytes = await session.send_and_read_async(message, GLib.PRIORITY_DEFAULT, cancellable);
    const status = message.get_status();
    if (status !== Soup.Status.OK)
        throw new Error(_('GitHub returned HTTP %d.').format(status));

    return bytes;
}

export async function getLatestRelease(cancellable) {
    const uname = Gio.Subprocess.new(['uname', '-m'], Gio.SubprocessFlags.STDOUT_PIPE);
    const [stdout] = await uname.communicate_utf8_async(null, cancellable);
    if (!uname.get_successful())
        throw new Error(_('Could not determine the system architecture.'));

    const architecture = stdout.trim();
    const assetName = assetNames.get(architecture);
    if (!assetName)
        throw new Error(_('Upstream does not provide a Linux build for %s.').format(architecture));

    const response = await fetchGitHub(`https://api.github.com/repos/${repository}/releases/latest`,
        'application/vnd.github+json', cancellable);
    const release = JSON.parse(new TextDecoder().decode(response.get_data()));
    const version = release.tag_name;
    if (typeof version !== 'string' || !versionPattern.test(version))
        throw new Error(_('GitHub returned an invalid release version.'));

    const asset = release.assets?.find(candidate => candidate.name === assetName);
    if (!asset || !Number.isSafeInteger(asset.size) || asset.size <= 0)
        throw new Error(_('Release %s has no usable build for %s.').format(version, architecture));

    return {
        version,
        size: asset.size,
        digest: asset.digest,
        url: `${REPOSITORY_URL}/releases/download/${version}/${assetName}`,
    };
}

export function getInstalledVersion(path) {
    if (!isExecutable(path) || !GLib.file_test(path, GLib.FileTest.IS_SYMLINK))
        return null;

    const target = GLib.file_read_link(path);
    const prefix = 'push2talk-';
    const version = target.slice(prefix.length);
    return target.startsWith(prefix) && versionPattern.test(version) ? version : null;
}

export async function installRelease(path, release, cancellable) {
    const bytes = await fetchGitHub(release.url, 'application/octet-stream', cancellable);
    if (bytes.get_size() !== release.size)
        throw new Error(_('The downloaded binary size does not match the release metadata.'));

    if (release.digest) {
        const hash = GLib.compute_checksum_for_bytes(GLib.ChecksumType.SHA256, bytes);
        if (release.digest !== `sha256:${hash}`)
            throw new Error(_('The downloaded binary failed SHA-256 verification.'));
    }

    const destination = Gio.File.new_for_path(path);
    const directory = destination.get_parent();
    if (GLib.mkdir_with_parents(directory.get_path(), 0o700) !== 0)
        throw new Error(_('Could not create the installation directory %s.').format(directory.get_path()));

    const binary = directory.get_child(`push2talk-${release.version}`);
    const id = GLib.uuid_string_random();
    const stagedBinary = directory.get_child(`.download-${id}`);
    const stagedLink = directory.get_child(`.activate-${id}`);
    const moveFlags = Gio.FileCopyFlags.OVERWRITE | Gio.FileCopyFlags.NO_FALLBACK_FOR_MOVE;

    try {
        await stagedBinary.replace_contents_bytes_async(bytes, null, false,
            Gio.FileCreateFlags.PRIVATE, cancellable);
        stagedBinary.set_attribute_uint32('unix::mode', 0o700, Gio.FileQueryInfoFlags.NONE, cancellable);
        stagedBinary.move(binary, moveFlags, cancellable, null);

        // Switch the executable and its version together after the file is ready.
        stagedLink.make_symbolic_link(binary.get_basename(), cancellable);
        stagedLink.move(destination, moveFlags, cancellable, null);
    } finally {
        for (const file of [stagedBinary, stagedLink]) {
            try {
                file.delete(null);
            } catch (error) {
                if (!error.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND))
                    console.error('Could not remove a temporary Push2Talk file:', error);
            }
        }
    }
}

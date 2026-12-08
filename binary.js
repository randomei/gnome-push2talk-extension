import GLib from 'gi://GLib';

export function getBinaryPath(uuid) {
    return GLib.build_filenamev([GLib.get_user_data_dir(), uuid, 'bin', 'push2talk']);
}

export function isExecutable(path) {
    return GLib.file_test(path, GLib.FileTest.IS_REGULAR) &&
        GLib.file_test(path, GLib.FileTest.IS_EXECUTABLE);
}

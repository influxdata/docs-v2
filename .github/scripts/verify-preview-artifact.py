"""Extract PR build output as static data, never as deployment instructions."""
import shutil
import stat
import sys
import zipfile
from pathlib import Path


def verify(archive_path, destination):
    destination = Path(destination)
    with zipfile.ZipFile(archive_path) as archive:
        # Bound both the compressed transfer and expanded files on hosted runners.
        entries = archive.infolist()
        if Path(archive_path).stat().st_size > 5 * 1024 ** 3 or len(entries) > 250000:
            raise ValueError('Artifact archive is too large')
        if sum(entry.file_size for entry in entries) > 20 * 1024 ** 3:
            raise ValueError('Expanded artifact is too large')
        names = set()
        for entry in entries:
            name = entry.filename.rstrip('/')
            parts = name.split('/')
            if (entry.orig_filename != entry.filename or '\\' in name or
                    any(ord(char) < 32 or ord(char) == 127 for char in name) or
                    any(part in ('', '.', '..') for part in parts) or
                    not (parts[0] == 'public' or name == 'preview-metadata.json') or
                    (name == 'public' and not entry.is_dir())):
                raise ValueError('Unsafe artifact path')
            mode = stat.S_IFMT(entry.external_attr >> 16)
            if mode not in (0, stat.S_IFREG, stat.S_IFDIR) or name in names:
                raise ValueError('Artifact links, special files, and duplicates are forbidden')
            if mode == stat.S_IFDIR and not entry.is_dir():
                raise ValueError('Inconsistent directory entry')
            limit = 65536 if name == 'preview-metadata.json' else 128 * 1024 ** 2
            if (entry.file_size > limit or entry.flag_bits & 1 or
                    entry.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED)):
                raise ValueError('Unsupported or oversized artifact entry')
            names.add(name)
        if not any(entry.filename == 'public/index.html' and not entry.is_dir() and
                   entry.file_size > 0 for entry in entries):
            raise ValueError('Artifact has no site index')
        destination.mkdir()
        try:
            for entry in entries:
                target = destination / entry.filename
                if entry.is_dir():
                    target.mkdir(parents=True, exist_ok=True)
                else:
                    target.parent.mkdir(parents=True, exist_ok=True)
                    # Copy in bounded chunks; never execute or preserve executable modes.
                    with archive.open(entry) as source, target.open('xb') as output:
                        copied = 0
                        while chunk := source.read(1024 * 1024):
                            copied += len(chunk)
                            if copied > entry.file_size:
                                raise ValueError('Artifact size mismatch')
                            output.write(chunk)
                        if copied != entry.file_size:
                            raise ValueError('Artifact size mismatch')
                    target.chmod(0o644)
        except Exception:
            shutil.rmtree(destination)
            raise


if __name__ == '__main__':
    verify(sys.argv[1], sys.argv[2])

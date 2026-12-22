import stat
import struct
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

SCRIPT = Path(__file__).with_name('verify-preview-artifact.py')


class PreviewArtifactTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.archive = self.root / 'artifact.zip'
        self.site = self.root / 'verified'

    def package(self, extra=()):
        with zipfile.ZipFile(self.archive, 'w') as archive:
            archive.writestr('public/index.html', '<h1>Preview</h1>')
            archive.writestr('public/.well-known/security.txt', 'contact')
            for name, contents in extra:
                archive.writestr(name, contents)

    def verify(self):
        return subprocess.run([sys.executable, str(SCRIPT), str(self.archive), str(self.site)],
                              capture_output=True, text=True)

    def test_static_site_and_hidden_files_are_extracted_as_data(self):
        self.package()
        result = self.verify()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual((self.site / 'public/index.html').read_text(), '<h1>Preview</h1>')
        self.assertEqual((self.site / 'public/.well-known/security.txt').read_text(), 'contact')
        self.assertFalse((self.site / 'public/index.html').stat().st_mode & 0o111)

    def test_unsafe_paths_and_deployment_instructions_are_rejected_before_extraction(self):
        for name in ['../escape', 'public/../../escape', '/absolute', 'public/./index.html',
                     'public//index.html', 'public/escape\\file', '.s3deploy.yml',
                     'deploy.sh', 'public/line\nfeed']:
            with self.subTest(name=name):
                self.package([(name, 'untrusted')])
                result = self.verify()
                self.assertNotEqual(result.returncode, 0)
                self.assertFalse(self.site.exists())
                self.assertFalse((self.root / 'escape').exists())

    def test_links_special_files_and_duplicate_paths_are_rejected(self):
        for mode in [stat.S_IFLNK, stat.S_IFIFO, stat.S_IFCHR]:
            with self.subTest(mode=mode):
                entry = zipfile.ZipInfo('public/unsafe')
                entry.create_system = 3
                entry.external_attr = (mode | 0o777) << 16
                self.package([(entry, '../outside')])
                self.assertNotEqual(self.verify().returncode, 0)
                self.assertFalse(self.site.exists())
        self.package([('public/index.html', 'replacement')])
        self.assertNotEqual(self.verify().returncode, 0)
        self.assertFalse(self.site.exists())

    def test_oversized_entries_and_metadata_are_rejected_before_writing(self):
        self.package([('public/large.bin', b'x')])
        blob = bytearray(self.archive.read_bytes())
        start = blob.rindex(b'PK\x01\x02')
        struct.pack_into('<I', blob, start + 24, 129 * 1024 ** 2)
        self.archive.write_bytes(blob)
        self.assertNotEqual(self.verify().returncode, 0)
        self.assertFalse(self.site.exists())
        self.package([('preview-metadata.json', 'x' * 65537)])
        self.assertNotEqual(self.verify().returncode, 0)
        self.assertFalse(self.site.exists())

    def test_incomplete_or_corrupt_site_leaves_no_publishable_directory(self):
        with zipfile.ZipFile(self.archive, 'w') as archive:
            archive.writestr('public/empty.txt', '')
        self.assertNotEqual(self.verify().returncode, 0)
        self.assertFalse(self.site.exists())
        self.package()
        self.archive.write_bytes(self.archive.read_bytes().replace(b'<h1>Preview</h1>', b'<h1>Corrupt</h1>'))
        self.assertNotEqual(self.verify().returncode, 0)
        self.assertFalse(self.site.exists())

    def test_a_directory_cannot_stand_in_for_the_site_index(self):
        with zipfile.ZipFile(self.archive, 'w') as archive:
            archive.writestr('public/index.html/', '')
        self.assertNotEqual(self.verify().returncode, 0)
        self.assertFalse(self.site.exists())


if __name__ == '__main__':
    unittest.main()

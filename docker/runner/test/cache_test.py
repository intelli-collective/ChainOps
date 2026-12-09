"""Cache integrity tests: real SHA-256 checker, no Docker or network required."""
import importlib.util
import pathlib
import tempfile
import subprocess
import unittest

spec = importlib.util.spec_from_file_location("cache", pathlib.Path(__file__).parents[1] / "scripts/cache.py")
cache = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cache)


class CacheIntegrity(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="chainops-cache-test-")
        self.addCleanup(self.temp.cleanup)
        root = pathlib.Path(self.temp.name)
        self.pristine, self.copy, self.manifest = root / "pristine", root / "workspace/.cache", root / "cache.sha256"
        self.pristine.mkdir()
        (self.pristine / "compiler").write_bytes(b"trusted compiler bytes")
        cache.make_manifest(self.pristine, self.manifest)

    def test_AC_T_M1_013_fresh_copy_and_hash_verification(self):
        (self.pristine / "compiler").chmod(0o444)
        cache.prepare(self.pristine, self.copy, self.manifest)
        cache.verify(self.copy, self.manifest)
        (self.copy / "compiler").write_bytes(b"tampered")
        with self.assertRaises(subprocess.CalledProcessError):
            cache.verify(self.copy, self.manifest)
        cache.prepare(self.pristine, self.copy, self.manifest)
        self.assertEqual((self.copy / "compiler").read_bytes(), b"trusted compiler bytes")

    def test_AC_T_M1_013_rejects_extra_and_missing_files(self):
        cache.prepare(self.pristine, self.copy, self.manifest)
        (self.copy / "extra").write_bytes(b"unexpected")
        with self.assertRaises(ValueError):
            cache.verify(self.copy, self.manifest)
        (self.copy / "extra").unlink()
        (self.copy / "compiler").unlink()
        with self.assertRaises(ValueError):
            cache.verify(self.copy, self.manifest)

    def test_AC_T_M1_013_rejects_manifest_traversal_and_empty_manifest(self):
        cache.prepare(self.pristine, self.copy, self.manifest)
        for text in ["", f"{'0' * 64}  ../outside\n", f"{'0' * 64}  /absolute\n"]:
            self.manifest.write_text(text, encoding="utf-8")
            with self.assertRaises(ValueError):
                cache.verify(self.copy, self.manifest)


if __name__ == "__main__":
    unittest.main()

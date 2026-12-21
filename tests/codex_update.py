import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch, sentinel

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "host"))
import codex_install as cli


class UpdateTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.old, self.new = [((26, 1215, n, 0), Path(directory.name) / str(n)) for n in (9, 10)]
        for _, folder in (self.old, self.new):
            exe = folder / cli.RELATIVE
            exe.parent.mkdir(parents=True)
            exe.touch()
        self.expected = str(self.new[1] / cli.RELATIVE)

    def test_both_registered(self):
        with patch.object(cli, "registered", return_value=[self.old, self.new]):
            self.assertEqual(cli.resolve(), self.expected)

    def test_removed(self):
        (self.old[1] / cli.RELATIVE).unlink()
        with patch.object(cli, "registered", return_value=[self.old, self.new]):
            self.assertEqual(cli.resolve(), self.expected)

    def test_update_during_launch(self):
        with patch.object(cli, "registered", side_effect=[[self.old], [self.new]]), \
             patch.object(cli.time, "sleep"), \
             patch.object(cli.subprocess, "Popen", side_effect=[FileNotFoundError(), sentinel.child]) as run:
            self.assertIs(cli.launch(["app-server"]), sentinel.child)
            self.assertEqual(run.call_args.args[0], [self.expected, "app-server"])
            self.assertEqual(run.call_count, 2)


if __name__ == "__main__":
    unittest.main()

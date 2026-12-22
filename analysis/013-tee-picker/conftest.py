"""Puts the 013 package and tool 009 (read only, for the Course Handicap) on sys.path so the contract tests can `import tees`."""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.normpath(os.path.join(HERE, "..", "009-shots-received"))
for p in (SHOTS, HERE):
    if p not in sys.path:
        sys.path.insert(0, p)

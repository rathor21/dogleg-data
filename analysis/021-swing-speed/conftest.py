"""Puts the 021 package and the 004 ball flight package on sys.path so the contract tests can
`import speed` and the 004 modules it reads."""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.normpath(os.path.join(HERE, "..", "004-ball-flight-laws"))
for p in (LAB, HERE):
    if p not in sys.path:
        sys.path.insert(0, p)

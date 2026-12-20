"""Puts the 005 package and the 004 model on sys.path so the contract tests
can `import air`, `import carry`, `import flight` and `import presets`."""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = HERE
MODEL_004 = os.path.normpath(os.path.join(HERE, "..", "004-ball-flight-laws"))
for p in (MODEL_004, PKG):
    if p not in sys.path:
        sys.path.insert(0, p)

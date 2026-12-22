"""Puts the 014 package and the 004 model (read only, for the flight check) on sys.path so the contract tests can `import rangeball`."""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_004 = os.path.normpath(os.path.join(HERE, "..", "004-ball-flight-laws"))
for p in (MODEL_004, HERE):
    if p not in sys.path:
        sys.path.insert(0, p)

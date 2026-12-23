"""Puts the 001 folder on sys.path so the tests can `import montecarlo`."""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

"""Puts the 015 package on sys.path so the contract tests can `import makeputt`."""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

"""Puts the 019 package on sys.path so the contract tests can `import tempo`."""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

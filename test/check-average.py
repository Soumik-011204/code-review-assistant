"""Check the bundled average.py example without executing arbitrary PR code."""

import difflib
import sys
from pathlib import Path


BEFORE = """def average(values):
    if not values:
        return 0
    return sum(values) / len(values)
"""
AFTER = """def average(values):
    return sum(values) / len(values)
"""


def run_average(source):
    scope = {}
    exec(source, scope)
    return scope["average"]([])


def main():
    fixture = Path(sys.argv[1]).read_text(encoding="utf-8-sig")
    patch = "".join(difflib.unified_diff(
        BEFORE.splitlines(keepends=True),
        AFTER.splitlines(keepends=True),
        fromfile="a/average.py",
        tofile="b/average.py",
    ))
    if fixture.rstrip("\n") != ("diff --git a/average.py b/average.py\n" + patch).rstrip("\n"):
        sys.exit("This check only supports the bundled average.diff example.")

    before = run_average(BEFORE)
    if before != 0:
        sys.exit("The original fixture should return 0 for an empty list.")
    try:
        run_average(AFTER)
    except ZeroDivisionError:
        print("Verified regression in average.py for average([])")
        print("Before: returned 0")
        print("After: raised ZeroDivisionError")
        print("Fix: restore the empty-list guard that returns 0.")
    else:
        sys.exit("The proposed fixture did not raise ZeroDivisionError.")


if __name__ == "__main__":
    main()

# /// script
# requires-python = ">=3.12"
# dependencies = ["fonttools[woff]"]
#
# [tool.uv]
# exclude-newer = "3d"
# no-build = true
# ///
"""Rebuild the showcase's Inter files from the full font that starter projects ship.

    uv run --locked apps/web/tools/fonts.py

  Inter-core.woff2      ASCII, Latin-1, common punctuation and key symbols. Preloaded.
  Inter-extended.woff2  Every other character. Loads only when a page needs one.

Both keep the full optical size axis and weights 400 to 900. To use a lighter
weight or another OpenType feature in the showcase, change it here first.
"""

import sys
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

WEB = Path(__file__).resolve().parent.parent
SOURCE = WEB.parent.parent / "packages/create-reflow/fonts/InterVariable.woff2"
PUBLIC = WEB / "app/public"
CORE = {*range(0x20, 0x7F), *range(0xA0, 0x100), *map(ord, "–—‘’“”•…€←↑→↓↗↵↻−⇧⌃⌘⌥⌫✓✗")}
# On by default in browsers, plus tnum for the many tabular numbers.
FEATURES = ["calt", "ccmp", "kern", "liga", "locl", "mark", "mkmk", "tnum"]


def subset(target: Path, chars: set[int]) -> None:
    font = TTFont(SOURCE, recalcTimestamp=False)
    # Without glyph names, macOS antialiases text differently on 1x displays.
    options = Options(
        layout_features=FEATURES, name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14], glyph_names=True
    )
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=chars)
    subsetter.subset(font)
    # The showcase stops at 700, but a lower maximum re-rounds every weight in
    # between, which visibly shifts text. Keeping 900 matches the full font.
    instantiateVariableFont(font, {"wght": (400, 400, 900)}, inplace=True)
    font.flavor = "woff2"
    font.save(target)


def unicode_range(chars: set[int]) -> str:
    runs: list[list[int]] = []
    for char in sorted(chars):
        if runs and char == runs[-1][1] + 1:
            runs[-1][1] = char
        else:
            runs.append([char, char])
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in runs)


def main() -> None:
    css = " ".join((PUBLIC / "fonts.css").read_text().split())
    available = set(TTFont(SOURCE).getBestCmap())
    stale = False
    for part, chars in (("core", available & CORE), ("extended", available - CORE)):
        target = PUBLIC / f"Inter-{part}.woff2"
        subset(target, chars)
        print(f"{target.name}: {target.stat().st_size:,} bytes, {len(chars)} characters")
        expected = f"unicode-range: {unicode_range(chars)};"
        if expected.lower() not in css.lower():
            stale = True
            print(f"  fonts.css needs:\n  {expected}")
    if stale:
        sys.exit("Update unicode-range in apps/web/app/public/fonts.css, then run this again.")


if __name__ == "__main__":
    main()

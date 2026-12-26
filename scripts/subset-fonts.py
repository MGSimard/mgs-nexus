# Splits each font into a core file, which is preloaded, and an extended one that loads only when a page needs it.
# Needs Python with fonttools and brotli. Run it after updating Geist, or when the site uses a new character.
import io
import json
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "src/assets/fonts"
PACKAGES = ROOT / "node_modules/@fontsource-variable"
# The social images draw text with the uncut Geist Serif, Geist and Geist Mono files, so keep them all.
SOURCES = {
    "Orbitron": FONTS / "Orbitron/Orbitron.woff2",
    "Geist": PACKAGES / "geist/files/geist-latin-wght-normal.woff2",
    "GeistMono": PACKAGES / "geist-mono/files/geist-mono-latin-wght-normal.woff2",
    "GeistSerif": FONTS / "GeistSerif/GeistSerif.woff2",
}
LATIN = {
    *range(0x100), 0x131, 0x152, 0x153, 0x2BB, 0x2BC, 0x2C6, 0x2DA, 0x2DC, 0x304, 0x308, 0x329,
    *range(0x2000, 0x2070), 0x20AC, 0x2122, 0x2191, 0x2193, 0x2212, 0x2215,
}
EVERY_CHARACTER = {"GeistSerif"}
# Kerning doesn't work across two files, so a character the site uses belongs in the core.
CORE = {*range(0x20, 0x7F), 0xA0, *map(ord, "×ÉáéĐạ–—‘’“”•…↓")}
# No rule asks for tnum on Geist, but browsers use it to number lists.
FEATURES = ["calt", "ccmp", "kern", "liga", "locl", "mark", "mkmk", "rlig", "tnum"]
# These cores also lose what the site never uses: named weights, tabular digits and letters for other languages.
# Geist isn't one of them, because it needs its tabular digits.
TRIMMED = {"Orbitron", "GeistMono", "GeistSerif"}
NEVER_USED = {"locl", "tnum"}
COPYRIGHT_AND_LICENSE = [0, 13, 14]
# 900, because <strong> inside a bold heading reaches it.
WEIGHTS = (400, 900)


def load(source):
    font = TTFont(source, recalcTimestamp=False)
    if "fvar" not in font:
        return font
    axis = font["fvar"].axes[0]
    if (axis.minValue, axis.maxValue) == WEIGHTS:
        return font
    font = instancer.instantiateVariableFont(font, {"wght": WEIGHTS})
    font.flavor = None
    buffer = io.BytesIO()
    font.save(buffer)
    buffer.seek(0)
    return TTFont(buffer, recalcTimestamp=False)


def write(source, characters, target, trim):
    font = load(source)
    if trim and "fvar" in font:
        font["fvar"].instances = []
    options = subset.Options()
    options.layout_features = [f for f in FEATURES if not (trim and f in NEVER_USED)]
    options.name_IDs = COPYRIGHT_AND_LICENSE
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=characters)
    subsetter.subset(font)
    # Leave the hmtx transform off. It saves 100 bytes, but Astro misreads the letter widths and the fallback font turns huge.
    font.flavor = "woff2"
    font.save(target)
    print(f"{target.relative_to(ROOT).as_posix()}  {target.stat().st_size} bytes")


def unicode_range(characters):
    spans = []
    for character in sorted(characters):
        if spans and spans[-1][1] == character - 1:
            spans[-1][1] = character
        else:
            spans.append([character, character])
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in spans)


ranges = {}
for family, source in SOURCES.items():
    covered = set(TTFont(source).getBestCmap())
    if family not in EVERY_CHARACTER:
        covered &= LATIN
    parts = {"core": covered & CORE, "extended": covered - CORE}
    ranges[family] = {part: unicode_range(characters) for part, characters in parts.items()}
    for part, characters in parts.items():
        write(source, characters, FONTS / family / f"{family}-{part}.woff2", part == "core" and family in TRIMMED)

(FONTS / "unicode-ranges.json").write_text(json.dumps(ranges, indent=2) + "\n", encoding="utf-8", newline="\n")

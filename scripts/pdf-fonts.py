"""Makes the two small fonts the PDF carries, from the site's own Overpass file.

    pip install fonttools brotli && python3 scripts/pdf-fonts.py
"""
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

CODES = range(32, 256)


def char(code):
    try:
        return ord(bytes([code]).decode("cp1252"))
    except UnicodeDecodeError:
        return None


lines = ["// Made by scripts/pdf-fonts.py. Letter widths in thousandths of the type size, for character codes 32 to 255. 0: not in the font."]
for name, weight in (("body", 500), ("bold", 850)):
    font = instantiateVariableFont(TTFont("public/fonts/overpass-latin.woff2"), {"wght": weight})
    options = subset.Options()
    options.hinting = False
    options.layout_features = []
    options.name_IDs = [0, 13, 14]
    options.drop_tables += ["GSUB", "GPOS", "GDEF", "STAT"]
    cut = subset.Subsetter(options)
    cut.populate(unicodes=[char(c) for c in CODES if char(c)])
    cut.subset(font)
    font.flavor = None
    font.save(f"app/src/fonts/overpass-{name}.ttf")
    cmap, metrics = font.getBestCmap(), font["hmtx"]
    scale = 1000 / font["head"].unitsPerEm
    widths = [round(metrics[cmap[char(c)]][0] * scale) if char(c) in cmap else 0 for c in CODES]
    lines.append(f"export const {name.upper()} = [{', '.join(map(str, widths))}];")
open("app/src/fonts/widths.ts", "w").write("\n".join(lines) + "\n")

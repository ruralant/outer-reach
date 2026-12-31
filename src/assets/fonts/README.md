# Fonts

- **Grenze** 600, for titles: a cross between blackletter and roman by Renata Polastri and Omnibus-Type, named after the German for "border".
- **Rosario** 400, 400 italic and 700, for everything else: a humanist sans, also by Omnibus-Type.

Both are under the SIL Open Font License (`OFL.txt`) and loaded through the `fonts` block in `astro.config.mjs`.

The files are subsets of the full TTFs from Google Fonts, 46 KB in all. They hold Basic Latin, every accented letter of Western Europe, and the macron vowels used for romanised words. Grenze has fewer symbols, since it only sets titles. Neither has arrows, so `→` falls back to a system font. To cut them again:

```sh
pip install fonttools brotli

FEATURES=kern,liga,ccmp,locl,mark,mkmk,lnum,tnum,calt

pyftsubset Grenze-SemiBold.ttf --output-file=grenze-latin-600-subset.woff2 \
  --flavor=woff2 --no-hinting --desubroutinize --layout-features=$FEATURES \
  --unicodes="U+0020-007E,U+00A0,U+00A3,U+00AB,U+00B0,U+00BB,U+00C0-0101,U+2013-2014,U+2018-2019,U+201C-201D,U+2026,U+20AC"

# The same for Rosario-Italic.ttf (400-italic) and Rosario-Bold.ttf (700)
pyftsubset Rosario-Regular.ttf --output-file=rosario-latin-400-subset.woff2 \
  --flavor=woff2 --no-hinting --desubroutinize --layout-features=$FEATURES \
  --unicodes="U+0020-007E,U+00A0,U+00A3,U+00A7,U+00A9,U+00AB,U+00B0-00B1,U+00B7,U+00BB-0101,U+0112-0113,U+012A-012B,U+014C-014D,U+0152-0153,U+016A-016B,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026,U+2032-2033,U+2082,U+20AC,U+2212,U+2248"
```

Digits are old-style by default. Add `font-variant-numeric: lining-nums` where they stand in a table or beside capitals.

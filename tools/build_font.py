"""把粉圓體縮到只含遊戲用到的字。用法：npm pack @fontsource/huninn 解壓後
python3 tools/build_font.py <package 目錄>。改了遊戲文字要重跑。"""
import glob, io, os, sys
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.merge import Merger
pkg = sys.argv[1]
main = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app/src/main')
need = set(range(0x20, 0x7f))
for f in glob.glob(main + '/java/**/*.kt', recursive=True) + [main + '/assets/species.json']:
    need |= {ord(c) for c in open(f, encoding='utf-8').read() if ord(c) > 0x7e}
got, parts = set(), []
tmp = os.path.join(pkg, '_tmp'); os.makedirs(tmp, exist_ok=True)
for f in sorted(glob.glob(pkg + '/files/huninn-*-400-normal*.woff2')):
    t = TTFont(f); have = (set(t.getBestCmap()) & need) - got
    if not have: continue
    o = subset.Options(); o.layout_features = []; o.hinting = False; o.drop_tables += ['vhea', 'vmtx', 'VORG']
    s = subset.Subsetter(o); s.populate(unicodes=have); s.subset(t)
    t.flavor = None; p = f'{tmp}/{len(parts)}.ttf'; t.save(p); parts.append(p); got |= have
out = main + '/assets/font/huninn.ttf'
m = Merger().merge(parts); m.save(out)
print(len(got), 'glyphs', os.path.getsize(out), 'bytes; missing:', ''.join(chr(c) for c in sorted(need - got)))
if need - got: sys.exit('有字沒有收進字型')

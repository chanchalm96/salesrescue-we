"""Builds the plugin's Bangla .po/.mo in plugin/translations (not shipped in the plugin: import them on translate.wordpress.org).

The JSON maps each English string in the plugin to its Bangla text. Run after changing strings.
"""
import json, re, struct, sys
from pathlib import Path

ROOT = Path("plugin/salesrescue-for-woocommerce")
# Kept outside the plugin: wordpress.org serves translations itself.
OUT = Path("plugin/translations")
DOMAIN = "salesrescue-for-woocommerce"
src = (ROOT / f"{DOMAIN}.php").read_text(encoding="utf-8")
pairs = json.loads((OUT / "salesrescue-for-woocommerce-bn_BD.json").read_text(encoding="utf-8"))

def php_unescape(text):
    return text.replace("\\'", "'").replace("\\\\", "\\")

used = [php_unescape(m) for m in re.findall(r"__\(\s*'((?:[^'\\]|\\.)*)'\s*,\s*'" + DOMAIN + "'", src)]
missing = sorted({u for u in used if php_unescape(u) not in {php_unescape(k) for k in pairs}})
if missing:
    print("missing Bangla for:", *missing, sep="\n  ")
    sys.exit(1)
table = {php_unescape(k): v.replace("\\'", "'") for k, v in pairs.items() if php_unescape(k) in set(used)}

def po_escape(text):
    return text.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")

header = (
    "Project-Id-Version: SalesRescue for WooCommerce\n"
    "Language: bn_BD\n"
    "MIME-Version: 1.0\n"
    "Content-Type: text/plain; charset=UTF-8\n"
    "Content-Transfer-Encoding: 8bit\n"
    "Plural-Forms: nplurals=2; plural=(n != 1);\n"
)
po = ['msgid ""', 'msgstr ""'] + [f'"{po_escape(line)}\\n"' for line in header.strip().split("\n")] + [""]
for en in sorted(table):
    po += [f'msgid "{po_escape(en)}"', f'msgstr "{po_escape(table[en])}"', ""]
(OUT / f"{DOMAIN}-bn_BD.po").write_text("\n".join(po), encoding="utf-8")

entries = [("", header)] + sorted(table.items())
ids = [e[0].encode() for e in entries]
strs = [e[1].encode() for e in entries]
n = len(entries)
o_ids = 28
o_strs = o_ids + n * 8
data_start = o_strs + n * 8
blob = b""
id_tab, str_tab = [], []
for b in ids:
    id_tab.append((len(b), data_start + len(blob))); blob += b + b"\0"
for b in strs:
    str_tab.append((len(b), data_start + len(blob))); blob += b + b"\0"
out = struct.pack("<7I", 0x950412DE, 0, n, o_ids, o_strs, 0, 0)
out += b"".join(struct.pack("<2I", *t) for t in id_tab) + b"".join(struct.pack("<2I", *t) for t in str_tab) + blob
(OUT / f"{DOMAIN}-bn_BD.mo").write_bytes(out)
print(f"{len(table)} strings -> plugin/translations/{DOMAIN}-bn_BD.po/.mo")

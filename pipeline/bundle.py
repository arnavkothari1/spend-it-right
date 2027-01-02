"""Pack the app into one HTML file that opens with a double-click. Writes preview.html.

The one-file copy leaves out the trained reader, which is too large, and relies on the rules. It leaves out the chat model too.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "app"


def as_function(name):
    """Turn an ES module into a function call that returns its exports."""
    code = (APP / f"{name}.js").read_text(encoding="utf-8")
    exports = re.findall(r"^export (?:const|(?:async )?function) (\w+)", code, re.M)
    code = re.sub(r"^export ", "", code, flags=re.M)
    code = re.sub(r'^import (\{.*?\}) from "\./(\w+)\.js";',     # "ask as askModel" is "ask: askModel" outside an import
                  lambda m: f"const {m[1].replace(' as ', ': ')} = {m[2]};", code, flags=re.M)
    return f"const {name} = (() => {{\n{code}\nreturn {{ {', '.join(exports)} }};\n}})();"


def main():
    page = (APP / "index.html").read_text(encoding="utf-8")
    css = (APP / "style.css").read_text(encoding="utf-8")
    data = (APP / "creators.json").read_text(encoding="utf-8").replace("<", "\\u003c")
    code = "\n".join(as_function(n) for n in ("engine", "hinglish", "reader", "understand", "saved", "colleague", "app"))
    code = re.sub(r'const HOME = "https[^"]*"', 'const HOME = ""', code)      # the one-file copy works offline
    fetch = 'fetch("creators.json").then(r => r.json())'
    assert fetch in code
    code = code.replace(fetch, 'Promise.resolve(JSON.parse(document.getElementById("creators").textContent))')
    page = page.replace('<link rel="stylesheet" href="style.css">', f"<style>{css}</style>")
    page = page.replace('<script type="module" src="app.js"></script>',
                        f'<script type="application/json" id="creators">{data}</script>\n<script type="module">\n{code}\n</script>')
    (ROOT / "preview.html").write_text(page, encoding="utf-8")


if __name__ == "__main__":
    main()

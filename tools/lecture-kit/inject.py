"""Add the lecture kit (figures, widgets, editor) to a lecture page.

python3 inject.py SPEC_MODULE in_dir out_dir
Idempotent: strips an earlier kit and earlier region markers first.
"""
import json, re, sys, os, importlib

KIT = os.path.join(os.path.dirname(__file__), 'kit')


def kit_parts():
    css = open(os.path.join(KIT, 'kit.css')).read()
    js = ''.join(open(os.path.join(KIT, n)).read() + '\n' for n in KIT_JS)
    return css, js


KIT_JS = ['core.js', 'w_poly.js', 'w_circ.js', 'w_ac.js', 'gens.js', 'w_more.js', 'w_sld.js', 'edit.js']  # gens.js: private (Drive), see README


def strip(s):
    s = re.sub(r'<!--eekit-->[\s\S]*?<!--/eekit-->', '', s)
    s = re.sub(r'<!--/?E:[a-z0-9_-]+-->', '', s)
    s = re.sub(r' data-edit="[a-z0-9_-]+"', '', s)
    return s


def end_of_div(s, start):
    """index just after the </div> that closes the <div ...> starting at start"""
    depth, i = 0, start
    tag = re.compile(r'<(/?)div\b[^>]*>')
    for m in tag.finditer(s, start):
        depth += -1 if m.group(1) else 1
        if depth == 0:
            return m.end()
    raise ValueError('unclosed div')


def widget(name, args=None):
    a = " data-a='" + json.dumps(args, ensure_ascii=False).replace("'", '&#39;') + "'" if args else ''
    return '<div class="eew" data-w="' + name + '"' + a + '></div>'


def place(s, needle, html, where='after', limit=None):
    i = s.find(needle, 0, limit)
    if i < 0:
        raise ValueError('anchor not found: ' + needle[:60])
    if s.find(needle, i + 1, limit) >= 0:
        raise ValueError('anchor not unique: ' + needle[:60])
    j = i if where == 'before' else i + len(needle)
    return s[:j] + html + s[j:]


def mark(s, open_re, name, kind='div'):
    m = re.search(open_re, s)
    if not m:
        return s
    st = m.start()
    if kind == 'div':
        en = end_of_div(s, st)
    else:
        en = s.index('</' + kind + '>', st) + len(kind) + 3
    tag_end = s.index('>', st)
    opening = s[st:tag_end] + ' data-edit="' + name + '"' + s[tag_end:tag_end + 1]
    return s[:st] + '<!--E:' + name + '-->' + opening + s[tag_end + 1:en] + '<!--/E:' + name + '-->' + s[en:]


def process(s, inserts):
    css, js = kit_parts()
    s = strip(s)
    body_html_end = s.index('<script', s.index('<body'))
    for needle, html, where in inserts:
        s = place(s, needle, html, where, body_html_end)
        body_html_end = s.index('<script', s.index('<body'))
    s = mark(s, r'<h1\b', 'title', 'h1')
    s = mark(s, r'<div class="goals"', 'goals')
    s = mark(s, r'<div class="theory"', 'theory')
    s = s.replace('</head>', '<!--eekit--><style>\n' + css + '</style><!--/eekit-->\n</head>', 1)
    i = s.rindex('</body>')
    s = s[:i] + '<!--eekit--><script>\n' + js + '</script><!--/eekit-->\n' + s[i:]
    return s


if __name__ == '__main__':
    spec = importlib.import_module(sys.argv[1]).SPEC
    src, out = sys.argv[2], sys.argv[3]
    os.makedirs(out, exist_ok=True)
    for code, inserts in spec.items():
        s = open(os.path.join(src, code + '.html')).read()
        open(os.path.join(out, code + '.html'), 'w').write(process(s, inserts))
        print(code, 'ok')

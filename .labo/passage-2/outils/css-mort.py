# Which rules of a stylesheet name a class or an id that no page, script or template of the site writes any more?
# Usage: python3 -I css-mort.py <site root> <file.css> [--ecrire]   (--ecrire rewrites the file without the dead rules)
import re, sys, os, glob
root, fichier = sys.argv[1], sys.argv[2]; ecrire = '--ecrire' in sys.argv
textes = []
for base, dirs, files in os.walk(root):
    rel = os.path.relpath(base, root)
    if rel.startswith(('.git', 'node_modules', 'tests', '.labo', 'docs', 'lighthouse', 'generateur/images/node_modules')): dirs[:] = []; continue
    for f in files:
        if f.endswith(('.html', '.js', '.mjs', '.json')): textes.append(open(os.path.join(base, f), encoding='utf8', errors='ignore').read())
tout = '\n'.join(textes); mots = set(re.findall(r'[A-Za-z_][\w-]*', tout))
# names built in pieces (« regarder-premiers__${x} »): keep a class when a template writes its prefix followed by ${
prefixes = set(re.findall(r'([A-Za-z_][\w-]*)\$\{', tout))
def vivant(nom): return nom in mots or any(nom.startswith(p) and len(p) > 3 for p in prefixes)
css = open(os.path.join(root, fichier), encoding='utf8').read()
def blocs(s):
    """[(prelude, body or None, start, end)] of the top level of s; comments stay glued to the rule that follows."""
    out = []; i = 0; n = len(s); debut = 0
    while i < n:
        if s.startswith('/*', i): i = s.index('*/', i) + 2; continue
        c = s[i]
        if c in '"\'':
            j = i + 1
            while s[j] != c: j += 2 if s[j] == '\\' else 1
            i = j + 1; continue
        if c == ';': out.append((s[debut:i + 1], None, debut, i + 1)); debut = i = i + 1; continue
        if c == '{':
            prof = 1; j = i + 1
            while prof:
                if s.startswith('/*', j): j = s.index('*/', j) + 2; continue
                if s[j] in '"\'':
                    q = s[j]; j += 1
                    while s[j] != q: j += 2 if s[j] == '\\' else 1
                elif s[j] == '{': prof += 1
                elif s[j] == '}': prof -= 1
                j += 1
            out.append((s[debut:i], s[i + 1:j - 1], debut, j)); debut = i = j; continue
        i += 1
    if s[debut:].strip(): out.append((s[debut:], None, debut, n))
    return out
morts = []
def decoupe(sel):
    part, prof, cour = [], 0, ''
    for ch in sel:
        if ch in '([': prof += 1
        if ch in ')]': prof -= 1
        if ch == ',' and not prof: part.append(cour); cour = ''
        else: cour += ch
    return part + [cour]
def sel_vivant(sel):
    nu = re.sub(r':not\((?:[^()]|\([^()]*\))*\)', '', sel)      # what :not() names may be absent
    # inside :is(), :where(), :has(): alive when at least one alternative is alive
    m = re.search(r':(?:is|where|has|not)\(', nu)
    if m:
        prof, j = 1, m.end()
        while prof: prof += {'(': 1, ')': -1}.get(nu[j], 0); j += 1
        dedans, reste = nu[m.end():j - 1], nu[:m.start()] + nu[j:]
        return sel_vivant(reste) and any(sel_vivant(x) for x in decoupe(dedans))
    return all(vivant(x) for x in re.findall(r'[.#]([A-Za-z_][\w-]*)', re.sub(r'\[[^\]]*\]', '', nu)))
def nettoyer(s):
    res = ''
    for prelude, corps, a, b in blocs(s):
        sel = re.sub(r'/\*.*?\*/', '', prelude, flags=re.S).strip()
        if corps is None or sel.startswith(('@font-face', '@keyframes', '@property', '@view-transition', ':root')): res += s[a:b]; continue
        if sel.startswith('@'):
            dedans = nettoyer(corps)
            if re.sub(r'/\*.*?\*/', '', dedans, flags=re.S).strip(): res += s[a:a + len(prelude)] + '{' + dedans + '}'
            else: morts.append((sel[:80], b - a))
            continue
        parts = decoupe(sel); vifs = [p for p in parts if sel_vivant(p)]
        if len(vifs) == len(parts): res += s[a:b]
        elif vifs: morts.append((', '.join(p.strip() for p in parts if p not in vifs)[:100], sum(len(p) for p in parts if p not in vifs))); res += s[a:a + prelude.rfind(sel)] + ', '.join(v.strip() for v in vifs) + '{' + corps + '}'
        else: morts.append((sel[:100].replace('\n', ' '), b - a))
    return res
propre = nettoyer(css)
print(f'{fichier}: {len(css.encode())} octets, {len(morts)} règles mortes, reste {len(propre.encode())}')
if '--voir' in sys.argv:
    for m, t in sorted(morts, key=lambda x: -x[1])[:60]: print(f'  {t:5d}  {m}')
if ecrire: open(os.path.join(root, fichier), 'w', encoding='utf8').write(re.sub(r'\n{3,}', '\n\n', propre))

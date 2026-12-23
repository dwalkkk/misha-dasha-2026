"""Check GitHub project-Pages asset paths on any OS without loading private media."""
from functools import lru_cache
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]


@lru_cache(maxsize=None)
def names(parent):
    return {entry.name for entry in parent.iterdir()} if parent.is_dir() else set()


def main():
    failures = []
    refs = set()

    def check(source, value):
        if not value or value.startswith(('#', '?', 'data:', 'blob:')):
            return
        url = urlsplit(value)
        if url.scheme or url.netloc or not url.path:
            return
        rel = unquote(url.path)
        if rel.startswith('/'):
            failures.append(f'{source}: absolute path escapes project prefix: {rel}')
            return
        # Lexical abspath keeps the spelling from HTML/JS on case-insensitive Windows.
        file = Path(os.path.abspath(source.parent / rel))
        if file.is_dir():
            file /= 'index.html'
        if not file.is_relative_to(ROOT) or not file.resolve().is_relative_to(ROOT):
            failures.append(f'{source}: outside project: {rel}')
            return
        parts = file.relative_to(ROOT).parts
        cursor = ROOT
        for part in parts:
            if part not in names(cursor):
                failures.append(f'{source.name}: missing or case mismatch: {rel}')
                break
            cursor /= part
        refs.add(file)

    class EntryParser(HTMLParser):
        def handle_starttag(self, tag, attrs):
            for k, v in attrs:
                if k in ('href', 'src', 'poster'):
                    check(self.source, v)

    for source in (ROOT / 'index.html', ROOT / 'admin/index.html'):
        parser = EntryParser()
        parser.source = source
        parser.feed(source.read_text(encoding='utf-8-sig'))
    for source in [*ROOT.glob('*.css'), *ROOT.glob('admin/*.css')]:
        for match in re.finditer(r'''url\(\s*['"]?([^)'"\s]+)''', source.read_text(encoding='utf-8-sig')):
            check(source, match[1])
    manifest = ROOT / 'manifest.json'
    data = json.loads(manifest.read_text(encoding='utf-8-sig'))
    check(manifest, data['start_url'])
    for icon in data['icons']:
        check(manifest, icon['src'])
    # Authored game data and loaded audio catalogs: full literal media references, not
    # generated paths, embedded base64, or the editor's hypothetical path examples.
    pattern = r'''["'`]((?:\./)?(?:media|fonts)/[^"'`\r\n$<>]+?\.(?:png|webp|jpe?g|gif|mp4|mp3|wav|m4a|ogg|woff2|ttf)(?:\?[^"'`\r\n]*)?)["'`]'''
    for source in [*ROOT.glob('*.js'), ROOT / 'media/sfx/sfx-cozy.js', ROOT / 'media/sfx/sfx-data.js']:
        for match in re.finditer(pattern, source.read_text(encoding='utf-8-sig'), flags=re.I):
            # Media URLs in these scripts are resolved against the game document, not JS file.
            check(ROOT / 'index.html', match[1])
    if failures:
        raise SystemExit('\n'.join(sorted(set(failures))))
    print(f'PASS: {len(refs)} unique local resources; entry pages, CSS, manifest and literal game/audio paths match case and Pages subpath.')


if __name__ == '__main__':
    main()

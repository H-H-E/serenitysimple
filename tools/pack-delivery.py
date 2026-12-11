#!/usr/bin/env python3
"""Deterministic binary delivery archives; no Git mutations or external dependencies."""
import argparse
import gzip
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import subprocess
import tarfile

ROOT = Path(__file__).resolve().parents[1]
PART_BYTES = 2_000_000
BEGIN = '# BEGIN GENERATED DELIVERY PATHS'
END = '# END GENERATED DELIVERY PATHS'


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def safe_path(value):
    p = PurePosixPath(value)
    if not value or p.is_absolute() or '\\' in value or ':' in value or any(x in ('', '.', '..') for x in value.split('/')):
        raise ValueError(f'Unsafe path: {value!r}')
    return value


def category(name):
    first = name.split('/')[0]
    return {'assets': 'public', 'artwork': 'artwork', 'docs': 'qa'}.get(first)


def visible_review(name):
    return ((name.startswith('docs/qa-final/contact-sheets/') and name.endswith('_rest.jpg'))
            or (name.startswith('docs/qa-art-review/corrections/overview-') and name.endswith('.webp')))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', help='Baseline Git commit; defaults to existing manifest or HEAD^')
    parser.add_argument('--source', default='HEAD', help='Commit used to discover changed/new binary paths')
    parser.add_argument('--add', action='append', default=[], help='Additional binary path, including an untracked new asset')
    parser.add_argument('--remove', action='append', default=[], help='Explicitly remove a retired archived path')
    args = parser.parse_args()
    delivery = ROOT / 'delivery'
    manifest_path = delivery / 'manifest.json'
    previous = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    base = git('rev-parse', args.base or previous.get('baseCommit', 'HEAD^')).decode().strip()
    source = git('rev-parse', args.source).decode().strip()
    candidates = {f['path'] for group in previous.get('groups', []) for f in group['files']}
    binary_changes = git('diff', '--numstat', '--no-renames', '--diff-filter=AM', '-z', base, source)
    for row in binary_changes.split(b'\0'):
        if not row:
            continue
        added, removed, name = row.split(b'\t', 2)
        if added == b'-' and removed == b'-':
            candidates.add(name.decode('utf-8'))
    candidates.update(args.add)
    candidates.difference_update(args.remove)
    # Delivery parts are never recursively archived; review overview images stay ordinary files.
    candidates = {safe_path(x) for x in candidates if not x.startswith('delivery/') and not visible_review(x)}
    unsupported = sorted(x for x in candidates if category(x) is None)
    if unsupported:
        raise ValueError(f'Binary paths outside the three approved groups: {unsupported}')
    missing = sorted(x for x in candidates if not (ROOT / x).is_file())
    if missing:
        raise FileNotFoundError(f'Restore archived files first with node tools/restore-delivery.mjs --all; missing: {missing[:10]}')
    delivery.mkdir(exist_ok=True)
    names = {'public': 'public-assets', 'artwork': 'source-artwork', 'qa': 'qa-documents'}
    result = {'schemaVersion': 1, 'baseCommit': base, 'sourceCommit': source,
              'format': 'ustar+gzip', 'partSizeLimit': PART_BYTES,
              'restoreCommand': 'node tools/restore-delivery.mjs --all',
              'updateCommand': f'python tools/pack-delivery.py --base {base}',
              'onlineReviewFiles': sorted(x.as_posix() for folder, pattern in [
                  (ROOT / 'docs/qa-final/contact-sheets', '*_rest.jpg'),
                  (ROOT / 'docs/qa-art-review/corrections', 'overview-*.webp')]
                  for x in [p.relative_to(ROOT) for p in folder.glob(pattern)]),
              'groups': []}
    expected_parts = set()
    for group in ('public', 'artwork', 'qa'):
        files = []
        tar_buffer = io.BytesIO()
        with tarfile.open(fileobj=tar_buffer, mode='w', format=tarfile.USTAR_FORMAT) as archive:
            for name in sorted(x for x in candidates if category(x) == group):
                src = ROOT / name
                if src.is_symlink():
                    raise ValueError(f'Refusing symlink: {name}')
                data = src.read_bytes()
                # Preserve every byte; the Git blob SHA supports direct comparison to the original commit.
                git_sha = hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()
                entry = {'path': name, 'bytes': len(data), 'sha256': digest(data), 'gitBlobSha': git_sha, 'mode': '100644'}
                info = tarfile.TarInfo(name)
                info.size = len(data)
                info.mode = 0o644
                info.uid = info.gid = info.mtime = 0
                info.uname = info.gname = ''
                archive.addfile(info, io.BytesIO(data))
                files.append(entry)
        tar_data = tar_buffer.getvalue()
        compressed = io.BytesIO()
        with gzip.GzipFile(fileobj=compressed, mode='wb', filename='', mtime=0, compresslevel=9) as stream:
            stream.write(tar_data)
        packed = compressed.getvalue()
        parts = []
        for index, start in enumerate(range(0, len(packed), PART_BYTES), 1):
            data = packed[start:start + PART_BYTES]
            name = f'delivery/{names[group]}.tar.gz.part-{index:03d}'
            (ROOT / name).write_bytes(data)
            expected_parts.add(name)
            parts.append({'path': name, 'bytes': len(data), 'sha256': digest(data)})
        result['groups'].append({'id': group, 'files': files, 'fileCount': len(files),
                                 'originalBytes': sum(x['bytes'] for x in files),
                                 'tarBytes': len(tar_data), 'tarSha256': digest(tar_data),
                                 'gzipBytes': len(packed), 'gzipSha256': digest(packed), 'parts': parts})
    # Remove obsolete parts of these exact archive families only.
    for prefix in names.values():
        for part in delivery.glob(prefix + '.tar.gz.part-*'):
            if part.relative_to(ROOT).as_posix() not in expected_parts:
                part.unlink()
    result['archivedFileCount'] = len(candidates)
    result['originalBytes'] = sum(g['originalBytes'] for g in result['groups'])
    result['gzipBytes'] = sum(g['gzipBytes'] for g in result['groups'])
    manifest_path.write_text(json.dumps(result, indent=2) + '\n')
    ignore_path = ROOT / '.gitignore'
    ignore = ignore_path.read_text()
    if BEGIN in ignore:
        before, rest = ignore.split(BEGIN, 1)
        _, after = rest.split(END, 1)
        ignore = before.rstrip() + after
    block = '\n'.join('/' + name.replace('[', '[[]').replace('*', '[*]').replace('?', '[?]') for name in sorted(candidates))
    ignore_path.write_text(ignore.rstrip() + f'\n\n{BEGIN}\n# Exact restored binary paths; immutable archives and manifest remain tracked.\n{block}\n{END}\n')
    print(json.dumps({'files': result['archivedFileCount'], 'originalBytes': result['originalBytes'],
                      'gzipBytes': result['gzipBytes'], 'parts': len(expected_parts),
                      'groups': [{'id': g['id'], 'files': g['fileCount'], 'parts': len(g['parts']), 'gzipBytes': g['gzipBytes']} for g in result['groups']]}, indent=2))


if __name__ == '__main__':
    main()

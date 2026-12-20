#!/usr/bin/env python3
"""Verify the shipped screens with zx-spectrum-screen and export lossless previews."""
import argparse
import importlib.util
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'src/assets/postcards'
PREVIEWS = ROOT / 'docs/postcards'
DEFAULT = Path.home() / '.codex/skills/zx-spectrum-screen/scripts/zx_screen.py'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--validator', type=Path, default=DEFAULT)
    parser.add_argument('--check', action='store_true', help='check existing previews without writing')
    parser.add_argument('names', nargs='*', help='card names without extension, defaults to all')
    args = parser.parse_args()
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location('zx_screen', args.validator)
    zx = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(zx)
    files = [ART / (name + '.scr') for name in args.names] or sorted(ART.glob('*.scr'))
    if not files:
        raise SystemExit('No postcards found')
    if not args.check:
        PREVIEWS.mkdir(parents=True, exist_ok=True)
    for path in files:
        screen = path.read_bytes()
        if len(screen) != 6912 or any(attr & 128 for attr in screen[6144:]):
            raise SystemExit(f'{path.name} has an invalid size or unexpected FLASH')
        image = zx.decode(screen)
        native = PREVIEWS / (path.stem + '.png')
        zoom = PREVIEWS / (path.stem + '@4.png')
        if not args.check:
            image.save(native)
            zx.nearest(image, 4).save(zoom)
        if zx.load_rgb(native).tobytes() != image.tobytes():
            raise SystemExit(f'{path.name} disagrees with its native preview')
        with zx.Image.open(zoom) as large:
            if large.size != (1024, 768) or large.convert('RGB').tobytes() != zx.nearest(image, 4).tobytes():
                raise SystemExit(f'{path.name} has a stale or filtered 4x preview')
        print(path.stem, end='  ')
        zx.command_validate(argparse.Namespace(input=native))


if __name__ == '__main__':
    main()

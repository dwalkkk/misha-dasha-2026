#!/usr/bin/env python3
"""Build a clean static Mini App bundle in dist-tgcloud/ for Telegram Serverless."""

from __future__ import annotations

import os
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist-tgcloud"

ROOT_EXACT_FILES = (
    "index.html",
    "manifest.json",
    "content-overrides.json",
)

FORBIDDEN_EXTS = {
    ".py", ".pyc", ".bat", ".cmd", ".exe", ".dll", ".sh", ".ps1", ".vbs", ".msi", ".log",
}

ALLOWED_ROOT_EXTS = {".css", ".js"}

STATIC_DIRS = (
    "fonts",
    "admin",
    "media/photos",
    "media/thumbs",
    "media/videos",
    "media/audio",
    "media/sprites",
)

SFX_SKIP_FILES = {
    "sfx-offline.js",   # only loaded for file:// protocol (~4.8 MB)
    "sfx-polish.js",    # unused legacy bundle
}

SFX_SKIP_DIRS = {
    "polish-original",
    "local",
}


def should_skip_name(name: str) -> bool:
    return name.startswith(".") or name in ("Thumbs.db", "__pycache__")


def copy_file(src: Path, dst: Path) -> int:
    ext = src.suffix.lower()
    if ext in FORBIDDEN_EXTS:
        raise RuntimeError(f"Refusing to copy forbidden executable/script file: {src}")
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)
    return src.stat().st_size


def copy_tree_filtered(rel_dir: str, skip_dirs: set[str] | None = None, skip_files: set[str] | None = None) -> tuple[int, int]:
    src_root = ROOT / rel_dir
    if not src_root.is_dir():
        return 0, 0
    count = 0
    total_bytes = 0
    skip_dirs = skip_dirs or set()
    skip_files = skip_files or set()

    for dirpath, dirnames, filenames in os.walk(src_root):
        dirnames[:] = [
            d for d in dirnames
            if not should_skip_name(d) and d not in skip_dirs
        ]
        cur = Path(dirpath)
        for fname in filenames:
            if should_skip_name(fname) or fname in skip_files:
                continue
            src = cur / fname
            if src.suffix.lower() in FORBIDDEN_EXTS:
                continue
            rel = src.relative_to(ROOT)
            total_bytes += copy_file(src, DIST / rel)
            count += 1
    return count, total_bytes


def main() -> int:
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir(parents=True, exist_ok=True)

    file_count = 0
    total_bytes = 0

    for fname in ROOT_EXACT_FILES:
        src = ROOT / fname
        if not src.is_file():
            print(f"[warn] Missing expected root file: {fname}", file=sys.stderr)
            continue
        total_bytes += copy_file(src, DIST / fname)
        file_count += 1

    for entry in sorted(ROOT.iterdir()):
        if not entry.is_file() or should_skip_name(entry.name):
            continue
        if entry.suffix.lower() in ALLOWED_ROOT_EXTS:
            total_bytes += copy_file(entry, DIST / entry.name)
            file_count += 1

    for rel_dir in STATIC_DIRS:
        c, b = copy_tree_filtered(rel_dir)
        file_count += c
        total_bytes += b

    c, b = copy_tree_filtered("media/sfx", skip_dirs=SFX_SKIP_DIRS, skip_files=SFX_SKIP_FILES)
    file_count += c
    total_bytes += b

    # Sanity verification
    if not (DIST / "index.html").is_file():
        print("[error] dist-tgcloud/index.html is missing!", file=sys.stderr)
        return 1

    largest: list[tuple[int, str]] = []
    for dirpath, _, filenames in os.walk(DIST):
        for fname in filenames:
            p = Path(dirpath) / fname
            if p.suffix.lower() in FORBIDDEN_EXTS or fname.startswith("."):
                print(f"[error] Forbidden file found in dist-tgcloud: {p}", file=sys.stderr)
                return 1
            largest.append((p.stat().st_size, p.relative_to(DIST).as_posix()))

    largest.sort(reverse=True)
    mb = total_bytes / (1024 * 1024)
    print(f"Built {DIST} -> {file_count} files, {mb:.2f} MB")
    print("Top 5 largest files:")
    for sz, rel in largest[:5]:
        print(f"  {sz / (1024 * 1024):6.2f} MB  {rel}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

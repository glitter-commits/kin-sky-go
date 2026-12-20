#!/usr/bin/env python3
"""Draw the Kin & Sky mark as install icons. No external image libraries."""
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "public" / "icons"
BG = (12, 18, 32, 255)
GOLD = (232, 200, 122, 255)
CREAM = (243, 234, 215, 255)


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path, size, pixels):
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            raw.extend(pixels(x, y))
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def point_in_poly(x, y, poly):
    inside = False
    j = len(poly) - 1
    for i, (xi, yi) in enumerate(poly):
        xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi):
            inside = not inside
        j = i
    return inside


def icon(size, maskable):
    def pixels(x, y):
        cx = cy = (size - 1) / 2
        scale = size / 64
        inset = 0.22 if maskable else 0.08
        star_scale = scale * (1 - inset * 2)
        ox = cx - 32 * star_scale
        oy = cy - 32 * star_scale
        poly = [(ox + px * star_scale, oy + py * star_scale) for px, py in (
            (32, 14), (34.5, 28), (48, 32), (34.5, 36), (32, 50), (29.5, 36), (16, 32), (29.5, 28)
        )]
        dx = x - cx
        dy = y - cy
        r = (dx * dx + dy * dy) ** 0.5
        ring = 20 * star_scale
        if point_in_poly(x + 0.5, y + 0.5, poly):
            return GOLD
        if abs(r - ring) <= max(1.1, scale * 0.8):
            return GOLD
        if maskable:
            return BG
        # Soft night corners, still opaque for install icons.
        return BG
    return pixels


def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    write_png(ROOT / "icon-192.png", 192, icon(192, False))
    write_png(ROOT / "icon-512.png", 512, icon(512, False))
    write_png(ROOT / "icon-192-maskable.png", 192, icon(192, True))
    write_png(ROOT / "icon-512-maskable.png", 512, icon(512, True))
    write_png(ROOT / "apple-touch-icon.png", 180, icon(180, False))
    print("wrote", ROOT)


if __name__ == "__main__":
    main()

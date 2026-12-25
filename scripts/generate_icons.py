import os
import math
import struct
import zlib

def make_png(width, height, rgba_bytes):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), 9)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', idat) + chunk(b'IEND', b'')

def render_icon(size, is_splash=False):
    # Ijar Pro emblem: deep midnight navy backdrop, emerald geometric building towers + gold key/check badge
    buf = bytearray(size * size * 4)
    cx = size / 2.0
    cy = size / 2.0
    scale = (size * 0.25) if is_splash else (size * 0.43)

    for y in range(size):
        ny = y / size
        bg_r = int(8 + 10 * (1.0 - ny))
        bg_g = int(15 + 16 * (1.0 - ny))
        bg_b = int(30 + 22 * (1.0 - ny))

        for x in range(size):
            dx = (x - cx) / scale
            dy = (y - cy) / scale
            r = math.hypot(dx, dy)

            pr, pg, pb, pa = bg_r, bg_g, bg_b, 255

            # Soft emerald ambient radial glow
            if r < 1.45:
                glow = max(0.0, 1.0 - r / 1.45) ** 2.3 * 0.24
                pr = min(255, int(pr + 16 * glow))
                pg = min(255, int(pg + 185 * glow))
                pb = min(255, int(pb + 129 * glow))

            # Rounded squircle medallion frame
            sq = (abs(dx) ** 4 + abs(dy) ** 4) ** 0.25
            if 0.84 <= sq <= 0.92:
                # Emerald-to-teal metallic border
                t = (dx + dy + 2.0) / 4.0
                pr = int(16 + 30 * t)
                pg = int(175 + 45 * t)
                pb = int(120 + 40 * t)
            elif sq < 0.84:
                pr, pg, pb = 11, 20, 38

                # Architectural building silhouette (3 towers: left, center tall, right)
                in_left = (-0.54 <= dx <= -0.22 and -0.10 <= dy <= 0.52)
                in_center = (-0.20 <= dx <= 0.20 and -0.46 <= dy <= 0.52)
                in_right = (0.22 <= dx <= 0.54 and 0.04 <= dy <= 0.52)

                # Sloped modern roof on center tower
                in_roof = (-0.20 <= dx <= 0.20 and dy < -0.46 and dy >= -0.58 + abs(dx) * 0.6)

                if in_center or in_roof:
                    pr, pg, pb = 16, 185, 129  # Vivid emerald center tower
                    # Lit windows grid
                    wx = (dx + 0.14) / 0.14
                    wy = (dy + 0.36) / 0.18
                    if -0.14 <= dx <= 0.14 and -0.36 <= dy <= 0.28:
                        fx = abs((wx - round(wx)))
                        fy = abs((wy - round(wy)))
                        if fx < 0.26 and fy < 0.28:
                            pr, pg, pb = 254, 243, 199
                elif in_left:
                    pr, pg, pb = 14, 140, 108
                    if -0.46 <= dx <= -0.30 and -0.02 <= dy <= 0.36:
                        wy = (dy + 0.02) / 0.16
                        if abs(wy - round(wy)) < 0.26:
                            pr, pg, pb = 167, 243, 208
                elif in_right:
                    pr, pg, pb = 14, 140, 108
                    if 0.30 <= dx <= 0.46 and 0.12 <= dy <= 0.38:
                        wy = (dy - 0.12) / 0.16
                        if abs(wy - round(wy)) < 0.26:
                            pr, pg, pb = 167, 243, 208

                # Warm gold ground base bar
                if -0.60 <= dx <= 0.60 and 0.50 <= dy <= 0.58:
                    pr, pg, pb = 245, 180, 45

                # Golden circular paid-check badge at bottom-right
                bx = dx - 0.38
                by = dy - 0.34
                br = math.hypot(bx, by)
                if br <= 0.23:
                    pr, pg, pb = 245, 158, 11
                    if br <= 0.18:
                        pr, pg, pb = 251, 191, 36
                    # Checkmark stroke inside badge
                    # segment 1: (-0.08, 0.01) -> (-0.01, 0.08)
                    # segment 2: (-0.01, 0.08) -> (0.10, -0.06)
                    d1 = abs((bx - by) + 0.09) / 1.414 if (-0.09 <= bx <= 0.00 and -0.01 <= by <= 0.10) else 9.0
                    d2 = abs((bx + by * 0.78) - 0.05) / 1.27 if (-0.02 <= bx <= 0.11 and -0.08 <= by <= 0.10) else 9.0
                    if min(d1, d2) < 0.032:
                        pr, pg, pb = 11, 20, 38

            idx = (y * size + x) * 4
            buf[idx] = pr
            buf[idx + 1] = pg
            buf[idx + 2] = pb
            buf[idx + 3] = pa

    return make_png(size, size, buf)

def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    pub = os.path.join(root, 'public')
    assets = os.path.join(root, 'assets')
    os.makedirs(pub, exist_ok=True)
    os.makedirs(assets, exist_ok=True)

    targets = [
        (os.path.join(pub, 'favicon.png'), 64, False),
        (os.path.join(pub, 'apple-touch-icon.png'), 180, False),
        (os.path.join(pub, 'pwa-192x192.png'), 192, False),
        (os.path.join(pub, 'pwa-512x512.png'), 512, False),
        (os.path.join(assets, 'icon.png'), 512, False),
        (os.path.join(assets, 'splash.png'), 1024, True),
    ]

    for path, sz, is_splash in targets:
        data = render_icon(sz, is_splash=is_splash)
        with open(path, 'wb') as f:
            f.write(data)
        print(f'Generated {path} ({sz}x{sz})')

if __name__ == '__main__':
    main()

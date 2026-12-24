import { AssetObject } from '@/types/domain';
import { escapeXml } from '@/core/security/security';

export interface ResolvedRasterImage {
  bytes: Uint8Array;
  dataUrl: string;
  format: 'PNG' | 'JPEG';
  widthPx: number;
  heightPx: number;
  isFallbackRaster: boolean;
}

function base64ToUint8(base64: string): Uint8Array {
  const clean = base64.replace(/\s+/g, '');
  if (typeof globalThis.atob === 'function') {
    const bin = globalThis.atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(clean, 'base64'));
}

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof globalThis.btoa === 'function') {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    return globalThis.btoa(bin);
  }
  return Buffer.from(bytes).toString('base64');
}

export function decodeSvgFromDataUrl(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  if (idx === -1) return dataUrl;
  const meta = dataUrl.slice(0, idx);
  const body = dataUrl.slice(idx + 1);
  if (meta.includes(';base64')) {
    return new TextDecoder().decode(base64ToUint8(body));
  }
  try {
    return decodeURIComponent(body);
  } catch {
    return body;
  }
}

/**
 * Overlays non-destructive callout annotations onto an SVG copy without
 * modifying the original asset stored in the repository.
 */
export function renderAnnotatedSvg(asset: AssetObject): string {
  let svg = decodeSvgFromDataUrl(asset.dataUrl);
  const w = asset.widthPx || 640;
  const h = asset.heightPx || 340;
  if (asset.annotations?.length) {
    const overlays = asset.annotations
      .map((a) => {
        const x1 = (a.xPct / 100) * w;
        const y1 = (a.yPct / 100) * h;
        const x2 = (a.leaderXPct / 100) * w;
        const y2 = (a.leaderYPct / 100) * h;
        const color = a.color || '#c62828';
        return `<g data-itl-callout="${escapeXml(a.id)}">
          <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="1.8"/>
          <circle cx="${x2}" cy="${y2}" r="11" fill="${color}" stroke="#ffffff" stroke-width="1.5"/>
          <text x="${x2}" y="${y2 + 4}" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="bold" fill="#ffffff">${escapeXml(a.number)}</text>
        </g>`;
      })
      .join('\n');
    const closeIdx = svg.lastIndexOf('</svg>');
    if (closeIdx !== -1) {
      svg = `${svg.slice(0, closeIdx)}\n${overlays}\n</svg>`;
    }
  }
  return svg;
}

/**
 * Pure-JS valid PNG encoder (CRC32 + deflate via CompressionStream/zlib fallback)
 * used ONLY when running without a browser HTMLCanvas (e.g. headless Node Vitest).
 */
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function writeChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  dv.setUint32(8 + data.length, crc);
  return out;
}

function createStructuredSchematicPng(width: number, height: number): Uint8Array {
  const w = Math.max(64, Math.min(320, width));
  const h = Math.max(40, Math.min(200, height));
  const raw = new Uint8Array(h * (1 + w * 4));
  for (let y = 0; y < h; y += 1) {
    const rowStart = y * (1 + w * 4);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < w; x += 1) {
      const idx = rowStart + 1 + x * 4;
      const border = x < 3 || x >= w - 3 || y < 3 || y >= h - 3;
      const header = y >= 3 && y < 22 && x >= 3 && x < w - 3;
      const box =
        y > h * 0.3 &&
        y < h * 0.78 &&
        x > w * 0.14 &&
        x < w * 0.86 &&
        (Math.abs(x - w * 0.14) < 3 ||
          Math.abs(x - w * 0.86) < 3 ||
          Math.abs(y - h * 0.3) < 3 ||
          Math.abs(y - h * 0.78) < 3);
      if (border || header || box) {
        raw[idx] = 22;
        raw[idx + 1] = 40;
        raw[idx + 2] = 68;
        raw[idx + 3] = 255;
      } else {
        raw[idx] = 244;
        raw[idx + 1] = 247;
        raw[idx + 2] = 250;
        raw[idx + 3] = 255;
      }
    }
  }
  // Uncompressed zlib stream (stored DEFLATE blocks) — zero extra deps, 100% valid PNG!
  const blocks: Uint8Array[] = [];
  let offset = 0;
  while (offset < raw.length) {
    const len = Math.min(65535, raw.length - offset);
    const isFinal = offset + len >= raw.length ? 1 : 0;
    const hdr = new Uint8Array(5);
    hdr[0] = isFinal;
    hdr[1] = len & 0xff;
    hdr[2] = (len >>> 8) & 0xff;
    const nlen = ~len & 0xffff;
    hdr[3] = nlen & 0xff;
    hdr[4] = (nlen >>> 8) & 0xff;
    blocks.push(hdr);
    blocks.push(raw.subarray(offset, offset + len));
    offset += len;
  }
  const zlibLen = 2 + blocks.reduce((s, b) => s + b.length, 0) + 4;
  const zlibBuf = new Uint8Array(zlibLen);
  zlibBuf[0] = 0x78;
  zlibBuf[1] = 0x01;
  let pos = 2;
  for (const b of blocks) {
    zlibBuf.set(b, pos);
    pos += b.length;
  }
  new DataView(zlibBuf.buffer).setUint32(pos, adler32(raw));

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, w);
  ihdrView.setUint32(4, h);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const c1 = writeChunk('IHDR', ihdr);
  const c2 = writeChunk('IDAT', zlibBuf);
  const c3 = writeChunk('IEND', new Uint8Array(0));
  const png = new Uint8Array(sig.length + c1.length + c2.length + c3.length);
  let p = 0;
  for (const part of [sig, c1, c2, c3]) {
    png.set(part, p);
    p += part.length;
  }
  return png;
}

/**
 * Resolves an AssetObject to embeddable high-resolution raster bytes (PNG/JPEG)
 * for PDF and Word DOCX export.
 * - Native PNG/JPEG assets are preserved directly (rotation applied if requested in browser).
 * - SVG assets (with non-destructive callouts) are rasterized via Canvas at print scale
 *   preserving exact aspect ratio and transparency.
 */
export async function resolveAssetToRaster(
  asset: AssetObject,
  targetDpi = 300,
): Promise<ResolvedRasterImage> {
  const isSvg = asset.mimeType === 'image/svg+xml' || asset.extension.toLowerCase() === 'svg';
  const isJpeg = asset.mimeType === 'image/jpeg' || asset.extension.toLowerCase() === 'jpg' || asset.extension.toLowerCase() === 'jpeg';
  const baseW = Math.max(1, asset.widthPx || 640);
  const baseH = Math.max(1, asset.heightPx || 360);

  // Direct raster binary when unrotated & PNG/JPEG
  if (!isSvg && asset.dataUrl.includes(';base64,') && (asset.rotationDeg || 0) % 360 === 0) {
    const [, b64] = asset.dataUrl.split(';base64,');
    const bytes = base64ToUint8(b64);
    return {
      bytes,
      dataUrl: asset.dataUrl,
      format: isJpeg ? 'JPEG' : 'PNG',
      widthPx: baseW,
      heightPx: baseH,
      isFallbackRaster: false,
    };
  }

  // Browser canvas rasterization (preserves SVG vector sharpness at high DPI, callouts, rotation & transparency)
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
  if (!isJsdom && typeof document !== 'undefined' && typeof Image !== 'undefined') {
    const scale = Math.min(3, Math.max(1.5, targetDpi / 150));
    const rotated = Math.abs((asset.rotationDeg || 0) % 180) === 90;
    const outW = Math.round((rotated ? baseH : baseW) * scale);
    const outH = Math.round((rotated ? baseW : baseH) * scale);
    const srcUrl = isSvg
      ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderAnnotatedSvg(asset))}`
      : asset.dataUrl;

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Image rasterization timed out')), 4000);
        const img = new Image();
        img.onload = () => {
          clearTimeout(timer);
          const canvas = document.createElement('canvas');
          canvas.width = outW;
          canvas.height = outH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas 2D context unavailable'));
            return;
          }
          ctx.clearRect(0, 0, outW, outH);
          ctx.translate(outW / 2, outH / 2);
          ctx.rotate(((asset.rotationDeg || 0) * Math.PI) / 180);
          ctx.drawImage(img, -(baseW * scale) / 2, -(baseH * scale) / 2, baseW * scale, baseH * scale);
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => {
          clearTimeout(timer);
          reject(new Error(`Failed to decode illustration ${asset.code}`));
        };
        img.src = srcUrl;
      });
      const [, b64] = dataUrl.split(';base64,');
      return {
        bytes: base64ToUint8(b64),
        dataUrl,
        format: 'PNG',
        widthPx: outW,
        heightPx: outH,
        isFallbackRaster: false,
      };
    } catch {
      // Fall through to deterministic schematic PNG if browser Image decoding fails
    }
  }

  // Non-browser fallback (Node/Vitest without Canvas)
  const fallback = createStructuredSchematicPng(Math.round(baseW / 4), Math.round(baseH / 4));
  const b64 = uint8ToBase64(fallback);
  return {
    bytes: fallback,
    dataUrl: `data:image/png;base64,${b64}`,
    format: 'PNG',
    widthPx: Math.round(baseW / 4),
    heightPx: Math.round(baseH / 4),
    isFallbackRaster: true,
  };
}

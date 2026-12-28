// Startup images for the app on an iPhone or iPad Home Screen: plain brown, the colour of the page, so that opening
// does not flash another colour. iOS takes only an image of exactly the screen's size, hence one for each.
import { crc32, deflateSync } from 'node:zlib';
import type { Plugin } from 'vite';

/** The page background (index.html, src/style.css). */
const BROWN = [0x24, 0x14, 0x0d];

/** The screens it is used on: portrait width and height in CSS pixels, and device pixels for each. */
const SCREENS: [number, number, number][] = [
  [390, 844, 3], // iPhone 12 Pro, 13 Pro
  [393, 852, 3], // iPhone 15 Pro
  [402, 874, 3], // iPhone 16 Pro
  [834, 1194, 2], // iPad Pro 11", 2018 to 2022
  [834, 1210, 2], // iPad Pro 11", M4 on
  [1024, 1366, 2], // iPad Pro 12.9"
  [1032, 1376, 2], // iPad Pro 13", M4 on
];

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, data.length + 8)), data.length + 8);
  return out;
}

/** A PNG of one colour: a palette of one, a bit for each pixel. */
function png(width: number, height: number): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([1, 3, 0, 0, 0], 8);
  const rows = Buffer.alloc((Math.ceil(width / 8) + 1) * height);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('PLTE', Buffer.from(BROWN)),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export function splashScreens(): Plugin {
  const images = SCREENS.flatMap(([w, h, ratio]) =>
    (['portrait', 'landscape'] as const).map((orientation) => {
      const [width, height] = orientation === 'portrait' ? [w * ratio, h * ratio] : [h * ratio, w * ratio];
      // iOS keeps `device-width` and `device-height` as in portrait, however it is held.
      const media = `screen and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: ${orientation})`;
      return { file: `splash/${width}x${height}.png`, width, height, media };
    }),
  );
  return {
    name: 'splash-screens',
    apply: 'build',
    transformIndexHtml: () =>
      images.map(({ file, media }) => ({
        tag: 'link',
        attrs: { rel: 'apple-touch-startup-image', media, href: `./${file}` },
        injectTo: 'head' as const,
      })),
    generateBundle() {
      for (const { file, width, height } of images) this.emitFile({ type: 'asset', fileName: file, source: png(width, height) });
    },
  };
}

/** The printed trail sign, as one SVG used for preview, print and download. */
import QRCode from 'qrcode';
import { saveUrl } from './download';

export interface Sign {
  readonly kind: 'checkpoint' | 'station';
  readonly name: string;
  /** Route name, or the station's region. */
  readonly context: string;
  readonly elevationM: number;
  readonly payload: string;
  readonly code: string;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** One path of unit squares, with the four-module quiet zone scanners need. */
export function qrPath(payload: string): { size: number; d: string } {
  const { modules } = QRCode.create(payload, { errorCorrectionLevel: 'Q' });
  const quiet = 4;
  let d = '';
  for (let y = 0; y < modules.size; y += 1) {
    for (let x = 0; x < modules.size; x += 1) {
      if (modules.get(y, x)) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
    }
  }
  return { size: modules.size + quiet * 2, d };
}

/** A4 portrait, 1 unit = 1 mm. Black on white: it is read outdoors, wet and in low light. */
export function signSvg(sign: Sign): string {
  const { size, d } = qrPath(sign.payload);
  const qr = 140;
  const nameSize = Math.min(18, 300 / Math.max(1, sign.name.length));
  const what =
    sign.kind === 'station'
      ? 'Scan here to start your trek and to check back in'
      : 'Scan here so rescuers know you passed';
  const font = `font-family="'Inter Variable', Inter, Helvetica, Arial, sans-serif"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" ${font} fill="#0a0a0b">
<rect width="210" height="297" fill="#fff"/>
<rect width="210" height="30" fill="#0a0a0b"/>
<text x="16" y="19" font-size="9" font-weight="600" fill="#fff">RescueBeacon</text>
<text x="194" y="19" font-size="7" text-anchor="end" fill="#fff">${sign.kind === 'station' ? 'Base station' : 'Trail checkpoint'}</text>
<text x="16" y="54" font-size="${nameSize.toFixed(1)}" font-weight="700">${esc(sign.name)}</text>
<text x="16" y="66" font-size="7" fill="#3f3f46">${esc(sign.context)} · ${sign.elevationM.toLocaleString('en-US')} m</text>
<g transform="translate(35 74) scale(${(qr / size).toFixed(5)})"><path d="${d}" fill="#000" shape-rendering="crispEdges"/></g>
<text x="105" y="226" font-size="8" font-weight="600" text-anchor="middle">${what}</text>
<text x="105" y="238" font-size="6" text-anchor="middle" fill="#3f3f46">Works without signal. Your phone sends it when signal returns.</text>
<line x1="16" x2="194" y1="248" y2="248" stroke="#0a0a0b" stroke-width=".4"/>
<text x="16" y="260" font-size="6" fill="#3f3f46">Camera not working? Type this code in the app</text>
<text x="16" y="279" font-size="18" font-weight="700">${esc(sign.code)}</text>
</svg>`;
}

export const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

const fileName = (sign: Sign, ext: string) =>
  `${sign.code}-${sign.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;

export function downloadSvg(sign: Sign) {
  saveUrl(svgUrl(signSvg(sign)), fileName(sign, 'svg'));
}

/** 2480 × 3508 px: A4 at 300 dpi. */
export async function downloadPng(sign: Sign): Promise<void> {
  const image = new Image(2480, 3508);
  image.src = svgUrl(signSvg(sign).replace('<svg ', '<svg width="2480" height="3508" '));
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 2480;
  canvas.height = 3508;
  canvas.getContext('2d')!.drawImage(image, 0, 0);
  saveUrl(canvas.toDataURL('image/png'), fileName(sign, 'png'));
}

const WIDTH = 900;
const HEIGHT = 1200;
const QR_SIZE = 620;
const BRAND = '#0a6c6d';

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not render the QR code'));
    image.src = src;
  });

/**
 * Saves a room's QR as a print-ready PNG card (room name, code, instruction),
 * drawn from the SVG already on screen.
 */
export async function downloadRoomQr(
  svg: SVGSVGElement,
  roomLabel: string,
  kind = 'ROOM'
): Promise<void> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(QR_SIZE));
  copy.setAttribute('height', String(QR_SIZE));
  const markup = new XMLSerializer().serializeToString(copy);
  const code = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`);

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = BRAND;
  ctx.fillRect(0, 0, WIDTH, 300);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 34px Inter, Arial, sans-serif';
  ctx.fillText(kind, WIDTH / 2, 110);
  ctx.font = '700 110px Inter, Arial, sans-serif';
  ctx.fillText(roomLabel, WIDTH / 2, 230, WIDTH - 80);

  ctx.drawImage(code, (WIDTH - QR_SIZE) / 2, 380, QR_SIZE, QR_SIZE);

  ctx.fillStyle = '#111827';
  ctx.font = '700 46px Inter, Arial, sans-serif';
  ctx.fillText('Scan to order', WIDTH / 2, 1080);
  ctx.fillStyle = '#475569';
  ctx.font = '400 32px Inter, Arial, sans-serif';
  ctx.fillText(
    kind === 'ROOM' ? 'Food, services and your room bill' : 'Order food and drinks from your phone',
    WIDTH / 2,
    1135
  );

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not create the image');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${kind.toLowerCase()}-${roomLabel.replace(/[^\w-]+/g, '-')}-qr.png`;
  link.click();
  // Revoking straight away can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type ShareCardFormat = 'story' | 'post';

export const INSTAGRAM_CHAT_URL = 'https://www.instagram.com/direct/inbox/';

export function buildTelegramShareUrl(shareUrl: string, shareText: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
}

export function buildWhatsAppShareUrl(shareUrl: string, shareText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`;
}

/**
 * Generates an ancient tied-parchment envelope share image (PNG Blob).
 *
 * SECURITY INVARIANT: This function intentionally accepts ONLY `format` and a
 * generic localized `headline` (e.g. "You have a letter"). It NEVER accepts or
 * renders letter text, recipient names, or passcodes into the image.
 */
export async function renderAncientEnvelopeShareBlob(
  format: ShareCardFormat,
  headline: string,
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const width = 1080;
  const height = format === 'story' ? 1920 : 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = width / 2;
  const cy = height / 2;

  // Aged parchment background with darkened ragged edges
  const bg = ctx.createRadialGradient(cx, cy - 40, 90, cx, cy, Math.max(width, height) * 0.72);
  bg.addColorStop(0, '#F1E2C2');
  bg.addColorStop(0.62, '#E0C89B');
  bg.addColorStop(1, '#B48F5B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle sepia age stains
  ctx.fillStyle = 'rgba(112, 74, 36, 0.1)';
  ctx.beginPath();
  ctx.arc(width * 0.19, height * 0.2, 200, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(width * 0.82, height * 0.79, 240, 0, Math.PI * 2);
  ctx.fill();

  // Subtle fold creases
  ctx.strokeStyle = 'rgba(74, 42, 18, 0.1)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, height);
  ctx.moveTo(0, cy);
  ctx.lineTo(width, cy);
  ctx.stroke();

  // Aged parchment border frame
  ctx.strokeStyle = 'rgba(44, 27, 16, 0.34)';
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 56, width - 112, height - 112);

  // Tied parchment envelope geometry
  const envW = 660;
  const envH = 384;
  const envX = cx - envW / 2;
  const envY = format === 'story' ? cy - 290 : cy - 275;

  ctx.save();
  ctx.shadowColor = 'rgba(44, 27, 16, 0.28)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#E6D0A3';
  ctx.fillRect(envX, envY, envW, envH);
  ctx.restore();

  ctx.strokeStyle = '#3C2415';
  ctx.lineWidth = 5;
  ctx.strokeRect(envX, envY, envW, envH);

  // Envelope diagonal folds
  ctx.strokeStyle = 'rgba(60, 36, 21, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(envX, envY + envH);
  ctx.lineTo(cx - 80, envY + envH * 0.5);
  ctx.moveTo(envX + envW, envY + envH);
  ctx.lineTo(cx + 80, envY + envH * 0.5);
  ctx.stroke();

  // Envelope top flap
  ctx.beginPath();
  ctx.moveTo(envX, envY);
  ctx.lineTo(cx, envY + 216);
  ctx.lineTo(envX + envW, envY);
  ctx.closePath();
  ctx.fillStyle = '#EDDAB5';
  ctx.fill();
  ctx.strokeStyle = '#3C2415';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Hemp twine crossing vertically and horizontally
  const sealY = envY + 198;
  ctx.strokeStyle = '#6E4E2E';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx, envY);
  ctx.lineTo(cx, envY + envH);
  ctx.moveTo(envX, sealY);
  ctx.lineTo(envX + envW, sealY);
  ctx.stroke();

  // Deep wine wax seal
  ctx.save();
  ctx.shadowColor = 'rgba(38, 10, 16, 0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#6A1628';
  ctx.beginPath();
  ctx.arc(cx, sealY, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#3B0914';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, sealY, 60, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 229, 202, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, sealY, 44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#F4E5CA';
  ctx.font = 'italic 50px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('A', cx, sealY + 3);

  // Site name & "You have a letter"
  const textStartY = envY + envH + (format === 'story' ? 140 : 105);
  ctx.fillStyle = '#4F3320';
  ctx.font = '600 32px Georgia, serif';
  ctx.fillText('A T E L I E R', cx, textStartY);

  ctx.fillStyle = '#2C1B10';
  ctx.font = 'italic 64px Georgia, serif';
  ctx.fillText(headline, cx, textStartY + 95);

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function shareOrDownloadAncientEnvelope(params: {
  format: ShareCardFormat;
  headline: string;
  slug: string;
}): Promise<'shared' | 'downloaded' | 'dismissed'> {
  const blob = await renderAncientEnvelopeShareBlob(params.format, params.headline);
  if (!blob) return 'dismissed';

  const fileName = `atelier-letter-${params.format}-${params.slug}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: 'Atelier',
        text: params.headline,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'dismissed';
      }
      // Fall through to download fallback if native share fails
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.download = fileName;
  anchor.href = objectUrl;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  return 'downloaded';
}

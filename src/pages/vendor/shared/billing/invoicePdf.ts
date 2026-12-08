/**
 * A one-page PDF for a subscription invoice, written by hand: a few lines of
 * text do not justify a PDF library. The built-in PDF fonts have no naira sign,
 * so amounts read "NGN".
 */
import type { BillingInvoiceDto } from '@/services/billing.service';
import { formatDate, LAGOS } from '@/utils/dateTime';

interface Line {
  text: string;
  x: number;
  y: number;
  size?: number;
  bold?: boolean;
}

const money = (n: number) => `NGN ${n.toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
const day = (value: string | null) => formatDate(value, { timeZone: LAGOS, fallback: '-' });

/** The fonts only cover Latin-1: drop accents outside it, and escape PDF syntax. */
const pdfText = (value: string) =>
  [...value.replace(/[–—]/g, '-')]
    .map((ch) => {
      if (ch.charCodeAt(0) <= 255) return ch;
      const plain = ch.normalize('NFD').replace(/\p{M}/gu, '');
      return plain && plain.charCodeAt(0) <= 255 ? plain : '?';
    })
    .join('')
    .replace(/[\\()]/g, '\\$&');

function toPdf(lines: Line[], rules: number[]): Uint8Array<ArrayBuffer> {
  const content = [
    ...rules.map((y) => `0.85 G 56 ${y} m 539 ${y} l S`),
    ...lines.map(
      (l) => `BT /F${l.bold ? 2 : 1} ${l.size ?? 11} Tf ${l.x} ${l.y} Td (${pdfText(l.text)}) Tj ET`
    ),
  ].join('\n');
  const font = (name: string) =>
    `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    // A4, in points.
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    font('Helvetica'),
    font('Helvetica-Bold'),
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];

  // Every character is one byte, so string lengths are the byte offsets.
  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Uint8Array.from(out, (ch) => ch.charCodeAt(0));
}

export function invoicePdf(
  inv: BillingInvoiceDto,
  billedTo: { name?: string; email?: string }
): Uint8Array<ArrayBuffer> {
  const paid = inv.status === 'paid';
  const status = paid
    ? 'PAID'
    : inv.status === 'void'
      ? 'VOID'
      : inv.status === 'draft'
        ? 'DRAFT'
        : 'AWAITING PAYMENT';

  const lines: Line[] = [
    { text: 'Rhace Enterprises LTD', x: 56, y: 780, size: 16, bold: true },
    { text: paid ? 'RECEIPT' : 'INVOICE', x: 440, y: 780, size: 16, bold: true },
    { text: inv.invoiceNumber, x: 440, y: 762 },
    { text: status, x: 440, y: 744, bold: true },
  ];

  let y = 700;
  const row = (label: string, value: string, bold = false) => {
    lines.push({ text: label, x: 56, y, bold }, { text: value, x: 330, y, bold });
    y -= 20;
  };

  if (billedTo.name) row('Billed to', billedTo.name.slice(0, 40));
  if (billedTo.email) row('Email', billedTo.email.slice(0, 40));
  row('Issued', day(inv.createdAt));
  if (paid) row('Paid on', day(inv.confirmedAt));
  else if (inv.status === 'pending_payment' && inv.dueDate) row('Due by', day(inv.dueDate));

  const firstRule = y;
  y -= 28;
  row('Description', `${inv.planName ?? 'Subscription'} plan`, true);
  row('Length', `${inv.monthsCovered} month${inv.monthsCovered === 1 ? '' : 's'}`);
  if (inv.periodStart) row('Period', `${day(inv.periodStart)} to ${day(inv.periodEnd)}`);

  const secondRule = y;
  y -= 28;
  row('Total', money(inv.totalDue), true);
  if (inv.taxAmount > 0) row('Includes tax', money(inv.taxAmount));
  if (inv.creditApplied > 0) row('Credit used', money(inv.creditApplied));
  if (inv.amountReceived > 0) row('Amount received', money(inv.amountReceived));
  row('Balance due', money(inv.status === 'void' ? 0 : inv.payable), true);

  return toPdf(lines, [firstRule, secondRule]);
}

export function downloadInvoice(
  inv: BillingInvoiceDto,
  billedTo: { name?: string; email?: string }
) {
  const url = URL.createObjectURL(
    new Blob([invoicePdf(inv, billedTo)], { type: 'application/pdf' })
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `${inv.invoiceNumber || 'invoice'}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}

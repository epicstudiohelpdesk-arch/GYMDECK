/**
 * GymDeck Owner Mobile - Official Membership Invoice PDF Generator
 *
 * Pure-JS A4 PDF generation via `pdf-lib` + `expo-file-system/legacy`.
 * Designed to match the Navy (#061A3A) & Amber/Gold (#F5A800) diagonal
 * executive template with GymDeck member & billing itemization data.
 */

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as FileSystem from 'expo-file-system/legacy';

export interface InvoicePdfInput {
  gymName: string;
  gymAddress?: string;
  gymEmail?: string;
  gymPhone?: string;
  gymTagline?: string;
  receiptNumber?: string;
  receiptDate?: string;
  memberName: string;
  memberCode?: string;
  memberAddress?: string;
  phone?: string;
  email?: string;
  planName: string;
  planDurationDays?: number;
  planPrice: number;
  joiningFee?: number;
  addonsTotal?: number;
  gstEnabled?: boolean;
  gstRate?: number;
  gstAmount?: number;
  totalAmount: number;
  paymentMethod: string;
}

export interface GeneratedInvoicePdf {
  uri: string;
  fileName: string;
  base64: string;
}

/**
 * Strip characters outside WinAnsi so StandardFonts (Helvetica) never throw.
 */
function toWinAnsiSafe(value: string): string {
  return String(value || '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatInrSafe(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  return `Rs. ${rounded.toLocaleString('en-IN')}`;
}

export async function generateInvoicePdf(input: InvoicePdfInput): Promise<GeneratedInvoicePdf> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait (pt)
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Reference template palette: Deep Navy + Vibrant Amber Gold + Crisp Slate
  const navy = rgb(6 / 255, 26 / 255, 58 / 255); // #061A3A
  const amber = rgb(245 / 255, 168 / 255, 0 / 255); // #F5A800
  const amberSoft = rgb(252 / 255, 198 / 255, 58 / 255);
  const white = rgb(1, 1, 1);
  const rowAltBg = rgb(243 / 255, 245 / 255, 248 / 255); // #F3F5F8
  const borderSlate = rgb(148 / 255, 163 / 255, 184 / 255);
  const textMuted = rgb(71 / 255, 85 / 255, 105 / 255);

  const safeGymName = toWinAnsiSafe(input.gymName || 'GYMDECK').toUpperCase();
  const safeTagline = toWinAnsiSafe(input.gymTagline || 'FITNESS & PERFORMANCE STUDIO').toUpperCase();
  const receiptDate = toWinAnsiSafe(
    input.receiptDate ||
      new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
  );
  const receiptNumber = toWinAnsiSafe(
    input.receiptNumber || `GD-${Date.now().toString().slice(-6)}`
  );

  // ── 1. Background Diagonal Geometric Shapes (SVG y-down from top-left) ─
  // Top-left deep navy header polygon
  page.drawSvgPath('M 0 0 L 418 0 L 366 94 L 0 94 Z', {
    x: 0,
    y: height,
    color: navy,
  });

  // Left-side amber/gold diagonal accent polygon
  page.drawSvgPath('M 0 94 L 366 94 L 0 582 Z', {
    x: 0,
    y: height,
    color: amber,
  });

  // Subtle '+' motif grid on the amber diagonal area
  for (let row = 0; row < 14; row++) {
    for (let col = 0; col < 10; col++) {
      const px = 16 + col * 28;
      const py = 112 + row * 28;
      // Keep inside left-side amber triangle: py - 94 < (488/366)*(366 - px)
      if (px < (366 * (582 - py)) / 488 - 14) {
        page.drawLine({
          start: { x: px - 3, y: height - py },
          end: { x: px + 3, y: height - py },
          thickness: 0.7,
          color: amberSoft,
        });
        page.drawLine({
          start: { x: px, y: height - (py - 3) },
          end: { x: px, y: height - (py + 3) },
          thickness: 0.7,
          color: amberSoft,
        });
      }
    }
  }

  // Bottom-right deep navy diagonal footer polygon
  page.drawSvgPath('M 372 841.89 L 595.28 841.89 L 595.28 492 L 204 841.89 Z', {
    x: 0,
    y: height,
    color: navy,
  });

  // ── 2. Subtle Dot Grids (Matching Reference Corners) ─────────────────
  // Top-center white dot grid inside navy header
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 6; c++) {
      page.drawCircle({
        x: 304 + c * 8.5,
        y: height - (16 + r * 8.5),
        size: 1.3,
        color: white,
      });
    }
  }

  // Mid-right navy dot grid
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 3; c++) {
      page.drawCircle({
        x: 562 + c * 8.5,
        y: height - (196 + r * 9.5),
        size: 1.2,
        color: navy,
      });
    }
  }

  // Bottom-left navy dot grid
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 3; c++) {
      page.drawCircle({
        x: 16 + c * 8.5,
        y: height - (754 + r * 9.5),
        size: 1.2,
        color: navy,
      });
    }
  }

  // Bottom-right white dot grid inside navy footer
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 7; c++) {
      page.drawCircle({
        x: 500 + c * 10,
        y: height - (808 + r * 9),
        size: 1.3,
        color: white,
      });
    }
  }

  // ── 3. Top-Left Brand Mark & Gym Title ───────────────────────────────
  // Geometric triangle mark (white outer, amber accent inner)
  page.drawSvgPath('M 42 68 L 62 28 L 82 68 L 71 68 L 62 49 L 53 68 Z', {
    x: 0,
    y: height,
    color: white,
  });
  page.drawSvgPath('M 55 68 L 62 54 L 69 68 Z', {
    x: 0,
    y: height,
    color: amber,
  });

  const displayBrand = safeGymName.length > 20 ? safeGymName.slice(0, 20) : safeGymName;
  page.drawText(displayBrand, {
    x: 92,
    y: height - 52,
    size: 20,
    font: fontBold,
    color: amber,
  });
  page.drawText(safeTagline.slice(0, 34), {
    x: 92,
    y: height - 67,
    size: 7.5,
    font: fontBold,
    color: white,
  });

  // ── 4. Top-Right Document Title & Receipt Number Pill ────────────────
  const titleText = 'PAYMENT RECEIPT';
  const titleW = fontBold.widthOfTextAtSize(titleText, 16);
  page.drawText(titleText, {
    x: width - 42 - titleW,
    y: height - 74,
    size: 16,
    font: fontBold,
    color: navy,
  });

  // Navy badge for Receipt Number
  const badgeW = 92;
  const badgeH = 22;
  const badgeX = width - 42 - badgeW;
  const badgeY = height - 122;
  page.drawRectangle({
    x: badgeX,
    y: badgeY,
    width: badgeW,
    height: badgeH,
    color: navy,
  });

  const badgeNumText = `# ${receiptNumber}`;
  const badgeNumW = fontBold.widthOfTextAtSize(badgeNumText, 10);
  page.drawText(badgeNumText, {
    x: badgeX + Math.max(8, (badgeW - badgeNumW) / 2),
    y: badgeY + 7,
    size: 10,
    font: fontBold,
    color: amber,
  });

  const recLabel = 'Receipt Number';
  const recLabelW = fontRegular.widthOfTextAtSize(recLabel, 8.5);
  page.drawText(recLabel, {
    x: badgeX - 10 - recLabelW,
    y: badgeY + 7.5,
    size: 8.5,
    font: fontRegular,
    color: navy,
  });

  // ── 5. Gym Contact Details on Left Amber Area ────────────────────────
  const gymContactRows: Array<{ label: string; value: string }> = [
    { label: 'Address:', value: toWinAnsiSafe(input.gymAddress || 'Registered Gym Branch') },
    { label: 'Mail:', value: toWinAnsiSafe(input.gymEmail || 'support@gymdeck.in') },
    { label: 'Phone:', value: toWinAnsiSafe(input.gymPhone || 'Desk Support') },
    { label: 'Mode:', value: toWinAnsiSafe(`${input.paymentMethod || 'CASH'} Settlement`) },
  ];

  gymContactRows.forEach((row, idx) => {
    const yPos = height - (124 + idx * 16);
    page.drawText(row.label, {
      x: 42,
      y: yPos,
      size: 8.5,
      font: fontBold,
      color: navy,
    });
    page.drawText(row.value.slice(0, 38), {
      x: 84,
      y: yPos,
      size: 8.5,
      font: fontRegular,
      color: navy,
    });
  });

  // ── 6. Customer/Member Details Strip + Date Pill ─────────────────────
  const stripY = height - 224;
  // White Member Details bar
  page.drawRectangle({
    x: 42,
    y: stripY,
    width: 300,
    height: 22,
    color: white,
  });
  page.drawText('Member Details', {
    x: 50,
    y: stripY + 7,
    size: 9,
    font: fontBold,
    color: navy,
  });

  // Amber Date bar
  const dateBarX = 396;
  const dateBarW = width - 42 - dateBarX;
  page.drawRectangle({
    x: dateBarX,
    y: stripY,
    width: dateBarW,
    height: 22,
    color: amber,
  });
  page.drawText('Date', {
    x: dateBarX + 12,
    y: stripY + 7,
    size: 9,
    font: fontBold,
    color: navy,
  });
  const dateValW = fontBold.widthOfTextAtSize(receiptDate, 9);
  page.drawText(receiptDate, {
    x: dateBarX + dateBarW - 12 - dateValW,
    y: stripY + 7,
    size: 9,
    font: fontBold,
    color: navy,
  });

  // Underlined Member Fields (2 rows matching reference)
  const fieldRow1Y = height - 256;
  page.drawText('Name:', { x: 42, y: fieldRow1Y, size: 8.5, font: fontBold, color: navy });
  page.drawText(toWinAnsiSafe(input.memberName || 'Member').slice(0, 32), {
    x: 76,
    y: fieldRow1Y + 1,
    size: 9,
    font: fontBold,
    color: navy,
  });
  page.drawLine({
    start: { x: 74, y: fieldRow1Y - 3 },
    end: { x: 300, y: fieldRow1Y - 3 },
    thickness: 0.7,
    color: navy,
  });

  page.drawText('Member ID:', { x: 314, y: fieldRow1Y, size: 8.5, font: fontBold, color: navy });
  page.drawText(toWinAnsiSafe(input.memberCode || 'ACTIVE').slice(0, 22), {
    x: 368,
    y: fieldRow1Y + 1,
    size: 9,
    font: fontBold,
    color: navy,
  });
  page.drawLine({
    start: { x: 365, y: fieldRow1Y - 3 },
    end: { x: width - 42, y: fieldRow1Y - 3 },
    thickness: 0.7,
    color: navy,
  });

  const fieldRow2Y = height - 282;
  page.drawText('Address:', { x: 42, y: fieldRow2Y, size: 8.5, font: fontBold, color: navy });
  page.drawText(toWinAnsiSafe(input.memberAddress || 'On File').slice(0, 26), {
    x: 84,
    y: fieldRow2Y + 1,
    size: 8.5,
    font: fontRegular,
    color: navy,
  });
  page.drawLine({
    start: { x: 82, y: fieldRow2Y - 3 },
    end: { x: 248, y: fieldRow2Y - 3 },
    thickness: 0.7,
    color: navy,
  });

  page.drawText('Phone:', { x: 258, y: fieldRow2Y, size: 8.5, font: fontBold, color: navy });
  page.drawText(toWinAnsiSafe(input.phone || '-').slice(0, 16), {
    x: 292,
    y: fieldRow2Y + 1,
    size: 8.5,
    font: fontRegular,
    color: navy,
  });
  page.drawLine({
    start: { x: 290, y: fieldRow2Y - 3 },
    end: { x: 392, y: fieldRow2Y - 3 },
    thickness: 0.7,
    color: navy,
  });

  page.drawText('Email:', { x: 402, y: fieldRow2Y, size: 8.5, font: fontBold, color: navy });
  page.drawText(toWinAnsiSafe(input.email || '-').slice(0, 24), {
    x: 432,
    y: fieldRow2Y + 1,
    size: 8.5,
    font: fontRegular,
    color: navy,
  });
  page.drawLine({
    start: { x: 430, y: fieldRow2Y - 3 },
    end: { x: width - 42, y: fieldRow2Y - 3 },
    thickness: 0.7,
    color: navy,
  });

  // ── 7. Main 4-Column Itemization Table ───────────────────────────────
  const tableX = 42;
  const tableW = width - 84; // 511.28
  const col1W = 66;  // Item No
  const col2W = 248; // Description
  const col3W = 92;  // Term / Qty
  const col4W = tableW - col1W - col2W - col3W; // Amount (105.28)

  const tableTopY = height - 308;
  const headerRowH = 28;

  // Table header background
  page.drawRectangle({
    x: tableX,
    y: tableTopY - headerRowH,
    width: tableW,
    height: headerRowH,
    color: navy,
  });

  const headerLabels = [
    { text: 'Item No', x: tableX + 14 },
    { text: 'Description', x: tableX + col1W + 86 },
    { text: 'Term / Qty', x: tableX + col1W + col2W + 18 },
    { text: 'Amount', x: tableX + col1W + col2W + col3W + 30 },
  ];
  headerLabels.forEach((h) => {
    page.drawText(h.text, {
      x: h.x,
      y: tableTopY - 18,
      size: 9.5,
      font: fontBold,
      color: white,
    });
  });

  // White vertical dividers inside table header
  [tableX + col1W, tableX + col1W + col2W, tableX + col1W + col2W + col3W].forEach((vx) => {
    page.drawLine({
      start: { x: vx, y: tableTopY },
      end: { x: vx, y: tableTopY - headerRowH },
      thickness: 0.9,
      color: white,
    });
  });

  // Build billing line items
  const billingRows: Array<{ no: string; desc: string; term: string; amount: string }> = [
    {
      no: '01',
      desc: `${toWinAnsiSafe(input.planName || 'Membership Plan')} Subscription`,
      term: input.planDurationDays ? `${input.planDurationDays} Days` : '1 Term',
      amount: formatInrSafe(input.planPrice || 0),
    },
  ];

  if ((input.joiningFee || 0) > 0) {
    billingRows.push({
      no: String(billingRows.length + 1).padStart(2, '0'),
      desc: 'One-Time Joining & Onboarding Fee',
      term: '1',
      amount: formatInrSafe(input.joiningFee || 0),
    });
  }

  if ((input.addonsTotal || 0) > 0) {
    billingRows.push({
      no: String(billingRows.length + 1).padStart(2, '0'),
      desc: 'Add-on Amenities & Coaching Services',
      term: '1',
      amount: formatInrSafe(input.addonsTotal || 0),
    });
  }

  billingRows.push({
    no: String(billingRows.length + 1).padStart(2, '0'),
    desc: input.gstEnabled ? `GST Tax (${input.gstRate || 18}%)` : 'Taxes & Surcharges (Inclusive)',
    term: input.gstEnabled ? `${input.gstRate || 18}%` : '0%',
    amount: formatInrSafe(input.gstEnabled ? Math.round(input.gstAmount || 0) : 0),
  });

  const totalBodyRows = 11; // 10 item rows + 1 total row = balanced reference height
  const bodyRowH = 29;
  let curY = tableTopY - headerRowH;

  for (let i = 0; i < totalBodyRows; i++) {
    const isTotalRow = i === totalBodyRows - 1;
    const rowY = curY - bodyRowH;
    const bg = isTotalRow ? navy : i % 2 === 1 ? rowAltBg : white;

    page.drawRectangle({
      x: tableX,
      y: rowY,
      width: tableW,
      height: bodyRowH,
      color: bg,
      borderColor: borderSlate,
      borderWidth: 0.65,
    });

    if (!isTotalRow) {
      // Column vertical lines
      [tableX + col1W, tableX + col1W + col2W, tableX + col1W + col2W + col3W].forEach((vx) => {
        page.drawLine({
          start: { x: vx, y: curY },
          end: { x: vx, y: rowY },
          thickness: 0.65,
          color: borderSlate,
        });
      });

      const item = billingRows[i];
      if (item) {
        page.drawText(item.no, {
          x: tableX + 24,
          y: rowY + 10,
          size: 9,
          font: fontBold,
          color: navy,
        });
        page.drawText(item.desc.slice(0, 44), {
          x: tableX + col1W + 12,
          y: rowY + 10,
          size: 9,
          font: fontRegular,
          color: navy,
        });
        const termW = fontRegular.widthOfTextAtSize(item.term, 9);
        page.drawText(item.term, {
          x: tableX + col1W + col2W + (col3W - termW) / 2,
          y: rowY + 10,
          size: 9,
          font: fontRegular,
          color: textMuted,
        });
        const amtW = fontBold.widthOfTextAtSize(item.amount, 9);
        page.drawText(item.amount, {
          x: tableX + tableW - 12 - amtW,
          y: rowY + 10,
          size: 9,
          font: fontBold,
          color: navy,
        });
      }
    } else {
      // Final Navy Summary Bar at Bottom of Table
      page.drawText('TOTAL AMOUNT PAID', {
        x: tableX + 14,
        y: rowY + 10,
        size: 10,
        font: fontBold,
        color: white,
      });
      const modeText = `PAID VIA ${toWinAnsiSafe(input.paymentMethod || 'CASH').toUpperCase()}`;
      page.drawText(modeText, {
        x: tableX + col1W + 120,
        y: rowY + 10.5,
        size: 8.5,
        font: fontBold,
        color: amber,
      });
      const grandStr = formatInrSafe(input.totalAmount);
      const grandW = fontBold.widthOfTextAtSize(grandStr, 11.5);
      page.drawText(grandStr, {
        x: tableX + tableW - 14 - grandW,
        y: rowY + 9.5,
        size: 11.5,
        font: fontBold,
        color: amber,
      });
    }

    curY = rowY;
  }

  // Faint centered geometric watermark over table (just like reference)
  const wmColor = rgb(226 / 255, 232 / 255, 240 / 255);
  page.drawSvgPath('M 250 540 L 297.6 446 L 345.2 540 L 323 540 L 297.6 488 L 272 540 Z', {
    x: 0,
    y: height,
    color: wmColor,
    opacity: 0.35,
  });

  // ── 8. Bottom Left Verification & Bottom Right Terms & Conditions ────
  const sigY1 = 104;
  page.drawText('Status:', { x: 76, y: sigY1, size: 8.5, font: fontBold, color: navy });
  page.drawText('ACTIVE / VERIFIED', { x: 116, y: sigY1 + 1, size: 8.5, font: fontBold, color: navy });
  page.drawLine({
    start: { x: 114, y: sigY1 - 3 },
    end: { x: 240, y: sigY1 - 3 },
    thickness: 0.7,
    color: navy,
  });

  const sigY2 = 76;
  page.drawText('Date:', { x: 76, y: sigY2, size: 8.5, font: fontBold, color: navy });
  page.drawText(receiptDate, { x: 116, y: sigY2 + 1, size: 8.5, font: fontRegular, color: navy });
  page.drawLine({
    start: { x: 114, y: sigY2 - 3 },
    end: { x: 240, y: sigY2 - 3 },
    thickness: 0.7,
    color: navy,
  });

  // Bottom-Right Terms & Conditions inside Navy diagonal block
  page.drawText('Terms & conditions', {
    x: 332,
    y: 114,
    size: 9.5,
    font: fontBold,
    color: white,
  });
  const termsLines = [
    `Official digital payment receipt issued by ${safeGymName}.`,
    'Membership fees are non-refundable and non-transferable.',
    'Access is subject to active plan validity and gym rules.',
    'For billing support, contact your gym front desk.',
  ];
  termsLines.forEach((line, idx) => {
    page.drawText(line, {
      x: 332,
      y: 98 - idx * 11,
      size: 7.2,
      font: fontRegular,
      color: rgb(203 / 255, 213 / 255, 225 / 255),
    });
  });

  const base64 = await pdfDoc.saveAsBase64({ dataUri: false });
  const safeNameSlug = (input.memberName || 'Member')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  const fileName = `Receipt_${safeNameSlug || 'Member'}_${receiptNumber}.pdf`;
  const dir = FileSystem.cacheDirectory || FileSystem.documentDirectory || '';
  const uri = `${dir}${fileName}`;

  await FileSystem.writeAsStringAsync(uri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return {
    uri,
    fileName,
    base64,
  };
}

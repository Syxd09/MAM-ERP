import jsPDF from "jspdf";
import { fmtDate } from "./erp";
import { LOGO_BASE64 } from "./logo-base64";
import { SEAL_BASE64 } from "./seal-base64";

export interface QuotationPDFData {
  quotation_number: string;
  customer_name: string;
  customer_company?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  customer_gst?: string | null;
  customer_address?: string | null;
  created_at: string;
  valid_until?: string | null;
  notes?: string | null;
  terms?: string | null;
  subtotal: number;
  discount_amount: number;
  discount_pct: number;
  gst_pct: number;
  gst_amount: number;
  grand_total: number;
  items: Array<{
    description: string;
    hsn_code?: string | null;
    quantity: number;
    unit?: string | null;
    unit_price: number;
    amount: number;
  }>;
  // New columns
  po_number?: string | null;
  po_date?: string | null;
  vehicle_no?: string | null;
  eway_no?: string | null;
  dc_no?: string | null;
  dc_date?: string | null;
  ship_to_name?: string | null;
  ship_to_company?: string | null;
  ship_to_address?: string | null;
  ship_to_gst?: string | null;
  copy_type?: "original" | "duplicate" | "transporter" | null;
  status?: string;
  bank_name?: string | null;
  bank_acc_no?: string | null;
  bank_ifsc?: string | null;
  company_pan?: string | null;
  document_title?: string | null;
  pdf_format?: string | null;
  signatory_company?: string | null;
  signatory_name?: string | null;
  print_seal?: boolean | null;
  logo_base64?: string | null;
  custom_styles?: any | null;
  preview?: boolean;
}

// Indian Rupees to Words converter
function numberToWords(num: number): string {
  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  if (num === 0) return 'Zero';

  function helper(n: number): string {
    let str = '';
    if (n > 99) {
      str += a[Math.floor(n / 100)] + ' Hundred ';
      n %= 100;
    }
    if (n > 19) {
      str += b[Math.floor(n / 10)] + ' ';
      n %= 10;
    }
    if (n > 0) {
      str += a[n] + ' ';
    }
    return str.trim();
  }

  let res = '';
  const crore = Math.floor(num / 10000000);
  num %= 10000000;
  if (crore > 0) {
    res += helper(crore) + ' Crore ';
  }
  const lakh = Math.floor(num / 100000);
  num %= 100000;
  if (lakh > 0) {
    res += helper(lakh) + ' Lakh ';
  }
  const thousand = Math.floor(num / 1000);
  num %= 1000;
  if (thousand > 0) {
    res += helper(thousand) + ' Thousand ';
  }
  if (num > 0) {
    res += helper(num);
  }

  return (res.trim() + ' Only').replace(/\s+/g, ' ');
}

export function generateQuotationPDF(q: QuotationPDFData): jsPDF | void {
  if (q.pdf_format === "classic") {
    return generateClassicPDF(q);
  }

  const styles = typeof q.custom_styles === "string" ? JSON.parse(q.custom_styles) : (q.custom_styles || {});
  const fontFamily = styles.font_family || "helvetica";
  const primaryColor = styles.primary_color || "#000000";
  const textColor = styles.text_color || "#000000";
  const lineColor = styles.line_color || "#000000";
  const lineWidth = Number(styles.line_width) !== undefined && !isNaN(Number(styles.line_width)) ? Number(styles.line_width) : 0.8;

  // Use points (pt) as unit. Page size: letter (612 x 792 pt).
  const doc = new jsPDF({ unit: "pt", format: "letter" });

  // 1. Draw Checkboxes (Top-Right)
  doc.setDrawColor(lineColor);
  doc.setLineWidth(lineWidth);

  const originalSelected = q.copy_type === "original";
  const duplicateSelected = q.copy_type === "duplicate";
  const transporterSelected = q.copy_type === "transporter";

  // Checkbox borders
  doc.rect(407.16, 129.36, 13.80, 8.88);
  doc.rect(454.08, 129.12, 14.16, 8.88);
  doc.rect(511.80, 129.48, 13.92, 8.88);

  // Draw fill inside selected copy type checkbox
  doc.setFillColor(primaryColor);
  if (originalSelected) {
    doc.rect(409.16, 131.36, 9.80, 4.88, "F");
  } else if (duplicateSelected) {
    doc.rect(456.08, 131.12, 10.16, 4.88, "F");
  } else if (transporterSelected) {
    doc.rect(513.80, 131.48, 9.92, 4.88, "F");
  }

  // Copy type labels text
  doc.setFont(fontFamily, "normal");
  doc.setFontSize(7);
  doc.setTextColor(textColor);
  doc.text("ORIGINAL/DUPLICATE/TRANSPORTER", 398.88, 148);

  // 2. Add Header Logo (Top-Left)
  const logoToUse = q.logo_base64 || LOGO_BASE64;
  const logoX = Number(styles.logo_x) !== undefined && !isNaN(Number(styles.logo_x)) ? Number(styles.logo_x) : 50.52;
  const logoY = Number(styles.logo_y) !== undefined && !isNaN(Number(styles.logo_y)) ? Number(styles.logo_y) : 55.08;
  const logoWidth = Number(styles.logo_width) !== undefined && !isNaN(Number(styles.logo_width)) ? Number(styles.logo_width) : 259.92;
  const logoHeight = Number(styles.logo_height) !== undefined && !isNaN(Number(styles.logo_height)) ? Number(styles.logo_height) : 77.04;

  try {
    doc.addImage(logoToUse, 'PNG', logoX, logoY, logoWidth, logoHeight);
  } catch (e) {
    console.error("Failed to add base64 header logo", e);
    // Draw placeholder in case of loading error
    doc.setFont(fontFamily, "bold");
    doc.setFontSize(16);
    doc.text("MAM INDUSTRIES", 50.52, 85);
    doc.setFont(fontFamily, "normal");
    doc.setFontSize(8);
    doc.text("Laser Cutting · Fabrication · Bending · Welding", 50.52, 98);
  }

  // Add Seller Header Details (Top-Right, beside the logo)
  doc.setFont(fontFamily, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(textColor);

  const sellerName = styles.seller_name || "MAM INDUSTRIES";
  const sAddr1 = styles.seller_address_line1 || "NO 113 7th MILE NAIDU LAYOUT,";
  const sAddr2 = styles.seller_address_line2 || "YELACHENAHALLI, KANAKAPURA ROAD,";
  const sAddr3 = styles.seller_address_line3 || "BANGALORE, Karnataka 560062, India";
  const sGst = !styles.seller_gstin || styles.seller_gstin === "29CTCPM1852L2ZC" ? "29CTCPM1851L1ZC" : styles.seller_gstin;
  const sEmail = styles.seller_email || "mamindustries19@gmail.com";
  const sWeb = styles.seller_web || "www.mamindustries.in";
  const sPhone = styles.seller_phone || "6381163159";
  const sOwner = styles.seller_owner || "Mari Muthu R";

  doc.text(sAddr1, 556.32, 68, { align: "right" });
  doc.text(sAddr2, 556.32, 78, { align: "right" });
  doc.text(sAddr3, 556.32, 88, { align: "right" });

  doc.setFont(fontFamily, "bold");
  doc.text(`GSTIN: ${sGst}`, 556.32, 98, { align: "right" });

  doc.setFont(fontFamily, "normal");
  doc.text(`Email: ${sEmail} | Web: ${sWeb}`, 556.32, 108, { align: "right" });

  const ownerName = q.signatory_name || sOwner;
  doc.text(`Mobile: ${sPhone} | Owner: ${ownerName}`, 556.32, 118, { align: "right" });

  // 3. Dynamic Column Sizing
  const activeCols = [
    { id: "sl_no", width: 42.84, label: styles.col_sl_no_label || "SL No" },
    { id: "description", width: 0, label: styles.col_description_label || "Description of Goods" },
    { id: "hsn", width: styles.show_hsn !== false ? 47.04 : 0, label: styles.col_hsn_label || "SAC" },
    { id: "rate", width: styles.show_rate !== false ? 56.76 : 0, label: styles.col_rate_label || "UNIT RATE" },
    { id: "qty", width: styles.show_qty !== false ? 39.96 : 0, label: styles.col_qty_label || "QTY" },
    { id: "unit", width: styles.show_unit !== false ? 37.20 : 0, label: styles.col_unit_label || "Per" },
    { id: "amount", width: styles.show_amount !== false ? 62.52 : 0, label: styles.col_amount_label || "Amount" }
  ];
  const totalWidth = 505.80; // 556.32 - 50.52
  const sumOthers = activeCols.reduce((sum, col) => col.id !== "description" ? sum + col.width : sum, 0);
  activeCols[1].width = totalWidth - sumOthers;

  let currentX = 50.52;
  const colCoords: Record<string, { start: number, end: number, width: number, label: string }> = {};
  activeCols.forEach(col => {
    if (col.width > 0 || col.id === "description") {
      colCoords[col.id] = {
        start: currentX,
        end: currentX + col.width,
        width: col.width,
        label: col.label
      };
      currentX += col.width;
    }
  });

  // 4. Draw Grid Lines
  // Outer border box
  doc.rect(50.52, 153.72, 505.80, 505.68);

  // Double horizontal lines around TAX INVOICE / QUOTATION title
  doc.line(50.52, 155.40, 556.32, 155.40);
  doc.line(50.52, 171.60, 556.32, 171.60);
  doc.line(50.52, 173.28, 556.32, 173.28);

  // Vertical details dividers
  if (colCoords.sl_no) doc.line(colCoords.sl_no.end, 174.12, colCoords.sl_no.end, 497.28);
  doc.line(359.88, 174.12, 359.88, 497.28);

  // Right details horizontal dividers
  doc.line(359.88, 189.48, 556.32, 189.48);
  doc.line(359.88, 205.92, 556.32, 205.92);
  doc.line(359.88, 219.84, 556.32, 219.84);
  doc.line(50.52, 233.76, 556.32, 233.76); // Splits Bill To and Ship To
  doc.line(359.88, 250.20, 556.32, 250.20);
  doc.line(359.88, 264.72, 556.32, 264.72);
  doc.line(359.88, 278.64, 556.32, 278.64);
  doc.line(50.52, 293.16, 556.32, 293.16); // Bottom of details section

  // Table columns vertical dividers
  if (colCoords.sl_no) doc.line(colCoords.sl_no.end, 293.16, colCoords.sl_no.end, 497.28);
  if (colCoords.description) doc.line(colCoords.description.end, 293.16, colCoords.description.end, 497.28);
  if (colCoords.hsn) doc.line(colCoords.hsn.end, 293.16, colCoords.hsn.end, 497.28);
  if (colCoords.rate) doc.line(colCoords.rate.end, 293.16, colCoords.rate.end, 497.28);
  
  // Vertical line at end of Qty column goes all the way to 659.40 to split bottom
  const bottomDividerX = colCoords.qty ? colCoords.qty.end : 456.60;
  doc.line(bottomDividerX, 293.16, bottomDividerX, 659.40);
  
  if (colCoords.unit) doc.line(colCoords.unit.end, 293.16, colCoords.unit.end, 497.28);

  // Table header horizontal line
  doc.line(50.52, 307.68, 556.32, 307.68);

  // Table bottom / totals lines
  doc.line(50.52, 497.28, 556.32, 497.28);
  doc.line(50.52, 511.80, 556.32, 511.80);
  
  const totalsVerticalX = colCoords.amount ? colCoords.amount.start : 493.80;
  doc.line(totalsVerticalX, 511.80, totalsVerticalX, 567.48); // Totals values boundary
  
  if (colCoords.description) {
    doc.line(colCoords.description.end, 497.28, colCoords.description.end, 567.48); // Extended down through Taxable Value/Round off row
  }
  
  doc.line(50.52, 567.48, 556.32, 567.48); // Bottom of Round off row
  doc.line(50.52, 579.48, 556.32, 579.48); // Bottom of Grand Total row

  // Bottom footer lines
  doc.line(50.52, 605.28, bottomDividerX, 605.28); // Bottom of Words row
  if (colCoords.sl_no) doc.line(colCoords.sl_no.end, 605.28, colCoords.sl_no.end, 659.40); // Received By boundary
  if (colCoords.description) doc.line(colCoords.description.end, 605.28, colCoords.description.end, 659.40); // PAN/Bank Details boundary

  // 4. Centered Document Title
  const docTitle = q.document_title || (q.status === "approved" ? "TAX INVOICE" : "QUOTATION");
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(11);
  doc.setTextColor(primaryColor);
  doc.text(docTitle, 303.42, 165, { align: "center" });
  doc.setTextColor(textColor);

  // 5. Billing and Shipping Address (Left Box)
  // Bill To (y = 174.12 to 233.76)
  let yBilling = 182;
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(7.5);
  doc.text("Bill To,", 55, yBilling);

  const billingLines: string[] = [];
  if (q.customer_company) {
    billingLines.push(q.customer_company);
    if (q.customer_name) {
      billingLines.push(q.customer_name);
    }
  } else {
    billingLines.push(q.customer_name);
  }

  if (q.customer_address) {
    const addrLines = doc.splitTextToSize(q.customer_address, 260);
    billingLines.push(...addrLines);
  }

  if (q.customer_gst) {
    billingLines.push(`GSTIN: ${q.customer_gst}`);
  }

  billingLines.forEach((line, index) => {
    doc.setFont(fontFamily, index === 0 ? "bold" : "normal");
    doc.setFontSize(7.5);
    const billingNameX = colCoords.sl_no ? colCoords.sl_no.end + 4.64 : 98;
    doc.text(line, billingNameX, yBilling + (index * 8.5));
  });

  // Ship To (y = 233.76 to 293.16)
  let yShipping = 241;
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(7.5);
  doc.text("Ship To,", 55, yShipping);

  const shippingLines: string[] = [];
  const shipToName = q.ship_to_name || q.customer_name;
  const shipToCompany = q.ship_to_company || q.customer_company;
  const shipToAddress = q.ship_to_address || q.customer_address;
  const shipToGst = q.ship_to_gst || q.customer_gst;

  if (shipToCompany) {
    shippingLines.push(shipToCompany);
    if (shipToName) {
      shippingLines.push(shipToName);
    }
  } else {
    shippingLines.push(shipToName);
  }

  if (shipToAddress) {
    const addrLines = doc.splitTextToSize(shipToAddress, 260);
    shippingLines.push(...addrLines);
  }

  if (shipToGst) {
    shippingLines.push(`GSTIN: ${shipToGst}`);
  }

  shippingLines.forEach((line, index) => {
    doc.setFont(fontFamily, index === 0 ? "bold" : "normal");
    doc.setFontSize(7.5);
    const shippingNameX = colCoords.sl_no ? colCoords.sl_no.end + 4.64 : 98;
    doc.text(line, shippingNameX, yShipping + (index * 8.5));
  });

  // 6. Right Side Metadata Block (y = 174.12 to 293.16)
  const drawMetaRow = (label: string, value: string | undefined | null, yPos: number) => {
    doc.setFont(fontFamily, "bold");
    doc.setFontSize(8);
    doc.text(label, 365, yPos);
    doc.setFont(fontFamily, "normal");
    doc.text(value || "", 430, yPos);
  };

  const numLabel = styles.quotation_no_label || (q.status === "approved" ? "INVOICE No:" : "QUOTATION No:");
  drawMetaRow(numLabel, q.quotation_number, 184);
  drawMetaRow("DATE:", styles.date_override || fmtDate(q.created_at), 200);
  drawMetaRow("PO No:", q.po_number || "", 214);
  drawMetaRow("Date:", q.po_date ? fmtDate(q.po_date) : "", 228);
  drawMetaRow("Vehicle No:", q.vehicle_no || "", 244);
  drawMetaRow("E-WAY No:", q.eway_no || "", 258);
  drawMetaRow("D.C.No.", q.dc_no || "", 272);
  drawMetaRow("Date:", q.dc_date ? fmtDate(q.dc_date) : "", 286);

  // 7. Table Headers (y = 293.16 to 307.68)
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(8);
  const headerY = 303;
  
  if (colCoords.sl_no) doc.text(colCoords.sl_no.label, colCoords.sl_no.start + colCoords.sl_no.width / 2, headerY, { align: "center" });
  if (colCoords.description) doc.text(colCoords.description.label, colCoords.description.start + 5, headerY);
  if (colCoords.hsn) doc.text(colCoords.hsn.label, colCoords.hsn.start + colCoords.hsn.width / 2, headerY, { align: "center" });
  if (colCoords.rate) doc.text(colCoords.rate.label, colCoords.rate.start + colCoords.rate.width / 2, headerY, { align: "center" });
  if (colCoords.qty) doc.text(colCoords.qty.label, colCoords.qty.start + colCoords.qty.width / 2, headerY, { align: "center" });
  if (colCoords.unit) doc.text(colCoords.unit.label, colCoords.unit.start + colCoords.unit.width / 2, headerY, { align: "center" });
  if (colCoords.amount) doc.text(colCoords.amount.label, colCoords.amount.start + colCoords.amount.width / 2, headerY, { align: "center" });

  // 8. Table Line Items (y = 307.68 to 497.28)
  let itemY = 319;
  doc.setFont(fontFamily, "normal");

  q.items.forEach((it, i) => {
    if (colCoords.sl_no) doc.text(String(i + 1), colCoords.sl_no.start + colCoords.sl_no.width / 2, itemY, { align: "center" });

    if (colCoords.description) {
      const descLines = doc.splitTextToSize(it.description, colCoords.description.width - 10);
      doc.text(descLines, colCoords.description.start + 5, itemY);
      
      if (colCoords.hsn) doc.text(it.hsn_code || "", colCoords.hsn.start + colCoords.hsn.width / 2, itemY, { align: "center" });
      if (colCoords.rate) doc.text(Number(it.unit_price).toFixed(2), colCoords.rate.end - 5, itemY, { align: "right" });
      if (colCoords.qty) doc.text(String(it.quantity), colCoords.qty.start + colCoords.qty.width / 2, itemY, { align: "center" });
      if (colCoords.unit) doc.text(it.unit || "pcs", colCoords.unit.start + colCoords.unit.width / 2, itemY, { align: "center" });
      if (colCoords.amount) doc.text(Number(it.amount).toFixed(2), colCoords.amount.end - 5, itemY, { align: "right" });

      itemY += Math.max(descLines.length * 10, 13);
    }
  });

  // 9. Totals Section (y = 497.28 to 578.64)
  // TOTAL row (y = 497.28 to 511.80)
  doc.setFont(fontFamily, "bold");
  const rightAlignValX = colCoords.amount ? colCoords.amount.end - 5 : 551;
  const rightAlignLabelX = colCoords.amount ? colCoords.amount.start - 41.8 : 452;
  const middleAlignPerX = colCoords.unit ? colCoords.unit.start + colCoords.unit.width / 2 : 475.20;

  doc.text("TOTAL", rightAlignLabelX, 506, { align: "right" });
  doc.text(q.subtotal.toFixed(2), rightAlignValX, 506, { align: "right" });

  // Taxeble Value row (y = 511.80 to 525.49)
  doc.text("Taxeble Value ", rightAlignLabelX, 520, { align: "right" });
  const taxableVal = q.subtotal - q.discount_amount;
  doc.text(taxableVal.toFixed(2), rightAlignValX, 520, { align: "right" });

  // SGST & CGST (y = 525.49 to 553.34)
  doc.setFont(fontFamily, "normal");
  doc.text("ADD SGST", rightAlignLabelX, 534, { align: "right" });
  doc.text(`${(q.gst_pct / 2)}%`, middleAlignPerX, 534, { align: "center" });
  doc.setFont(fontFamily, "bold");
  doc.text((q.gst_amount / 2).toFixed(2), rightAlignValX, 534, { align: "right" });

  doc.setFont(fontFamily, "normal");
  doc.text("ADD CGST", rightAlignLabelX, 548, { align: "right" });
  doc.text(`${(q.gst_pct / 2)}%`, middleAlignPerX, 548, { align: "center" });
  doc.setFont(fontFamily, "bold");
  doc.text((q.gst_amount / 2).toFixed(2), rightAlignValX, 548, { align: "right" });

  // Round off (y = 553.34 to 566.64)
  doc.setFont(fontFamily, "normal");
  doc.text("Round off", rightAlignLabelX, 562, { align: "right" });
  const finalTotal = Math.round(q.grand_total);
  const roundOff = finalTotal - (taxableVal + q.gst_amount);
  doc.text(roundOff.toFixed(2), rightAlignValX, 562, { align: "right" });

  // Grand Total (y = 566.64 to 578.64)
  doc.setFont(fontFamily, "bold");
  doc.text("Grand Total", rightAlignLabelX, 574.5, { align: "right" });
  doc.text(finalTotal.toFixed(2), rightAlignValX, 574.5, { align: "right" });

  // Print Terms & Conditions beside Totals (inside the outer box on the left side)
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(0, 0, 0);
  doc.text("Terms & Conditions:", 55, 506); // Placed in the row above (TOTAL row)
  doc.setFont(fontFamily, "normal");
  const termsVal = q.terms || [
    "Delivery: 25 to 30 days",
    "Quotation valid : 20 Days",
    "Payment Terms: 50% Advance 50% remaining delivery"
  ].join("\n");
  const termsLines = doc.splitTextToSize(termsVal, colCoords.description ? colCoords.description.end - 55 - 8 : 230);
  doc.text(termsLines, 55, 522); // Placed in the row below

  // 10. Footer Section (y = 578.64 to 659.40)
  // Amount in words
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(7);
  const labelText = "Amount Chargeble in Rupees (in words) : ";
  doc.text(labelText, 55, 590);

  const labelWidth = doc.getTextWidth(labelText);
  doc.setFont(fontFamily, "normal");
  const wordsValText = numberToWords(finalTotal);
  const wordsLines = doc.splitTextToSize(wordsValText, 390 - labelWidth);
  doc.text(wordsLines, 55 + labelWidth, 590);

  // For MAM Industries & Authorised Signatory
  const sigCenterX = bottomDividerX + (556.32 - bottomDividerX) / 2;
  doc.setFont(fontFamily, "bold");
  const sigCompany = q.signatory_company || "For MAM INDUSTRIES";
  doc.setTextColor(primaryColor);
  doc.text(sigCompany, sigCenterX, 590, { align: "center" });
  doc.setTextColor(textColor);

  if (q.print_seal) {
    try {
      doc.addImage(SEAL_BASE64, 'PNG', sigCenterX - 30.00, 592.00, 60.00, 59.00);
    } catch (e) {
      console.error("Failed to add seal image", e);
    }
  }

  doc.setFont(fontFamily, "normal");
  const sigName = q.signatory_name || "Authorised Signatory";
  doc.text(sigName, sigCenterX, 652, { align: "center" });

  // Received By Block (x = 50.52 to 93.36)
  doc.setFont(fontFamily, "bold");
  const receivedByCenterX = colCoords.sl_no ? colCoords.sl_no.start + colCoords.sl_no.width / 2 : 71.94;
  doc.text("RECEIVED", receivedByCenterX, 622, { align: "center" });
  doc.text("BY", receivedByCenterX, 634, { align: "center" });

  // Company PAN and note
  const panDetailsStartX = colCoords.description ? colCoords.description.start + 4.64 : 98;
  doc.setFont(fontFamily, "normal");
  doc.text(`Company's PAN: ${q.company_pan || ""}`, panDetailsStartX, 620);
  doc.text("Note:Please make cheques in favour of", panDetailsStartX, 632);
  doc.setFont(fontFamily, "bold");
  doc.text(`"${sellerName.toUpperCase()}"`, panDetailsStartX, 644);

  // Bank details block
  const bankDetailsStartX = colCoords.description ? colCoords.description.end + 5.16 : 318;
  doc.setFont(fontFamily, "bold");
  doc.text("COMPANY BANK DETAILS", bankDetailsStartX, 620);
  doc.setFont(fontFamily, "normal");
  doc.text(`BANK NAME: ${q.bank_name || "BANK OF INDIA"}`, bankDetailsStartX, 630);
  doc.text(`A/C NO : ${q.bank_acc_no || ""}`, bankDetailsStartX, 640);
  doc.text(`BRANCH & IFSC: ${q.bank_ifsc || ""}`, bankDetailsStartX, 650);

  // Notes in the old place of terms (outside the main border box at the bottom)
  if (q.notes) {
    const footerY = 675;
    doc.setFont(fontFamily, "bold");
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    doc.text("Notes:", 55, footerY);
    doc.setFont(fontFamily, "normal");
    const notesLines = doc.splitTextToSize(q.notes, 500);
    doc.text(notesLines, 55, footerY + 11);
  }

  if (q.preview) {
    return doc;
  }
  doc.save(`${q.quotation_number}.pdf`);
}

export function generateClassicPDF(q: QuotationPDFData): jsPDF | void {
  // Use points (pt) as unit. Page size: letter (612 x 792 pt).
  const doc = new jsPDF({ unit: "pt", format: "letter" });

  const styles = typeof q.custom_styles === "string" ? JSON.parse(q.custom_styles) : (q.custom_styles || {});
  const fontFamily = styles.font_family || "helvetica";
  const primaryColor = styles.primary_color || "#000000";
  const textColor = styles.text_color || "#000000";
  const lineColor = styles.line_color || "#000000";
  const lineWidth = Number(styles.line_width) !== undefined && !isNaN(Number(styles.line_width)) ? Number(styles.line_width) : 0.8;

  // 1. Add Base64 Logo First (Top-Left)
  const logoToUse = q.logo_base64 || LOGO_BASE64;
  const logoX = Number(styles.logo_x) !== undefined && !isNaN(Number(styles.logo_x)) ? Number(styles.logo_x) : 40.00;
  const logoY = Number(styles.logo_y) !== undefined && !isNaN(Number(styles.logo_y)) ? Number(styles.logo_y) : 56.50;
  const logoWidth = Number(styles.logo_width) !== undefined && !isNaN(Number(styles.logo_width)) ? Number(styles.logo_width) : 320.00;
  const logoHeight = Number(styles.logo_height) !== undefined && !isNaN(Number(styles.logo_height)) ? Number(styles.logo_height) : 95.00;

  try {
    doc.addImage(logoToUse, 'PNG', logoX, logoY, logoWidth, logoHeight);
  } catch (e) {
    console.error("Failed to add base64 header logo in classic PDF", e);
  }

  // Add Seller Header Details (Top-Right, beside the logo in classic)
  doc.setFont(fontFamily, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(textColor);

  const sAddr1 = styles.seller_address_line1 || "NO 113 7th MILE NAIDU LAYOUT,";
  const sAddr2 = styles.seller_address_line2 || "YELACHENAHALLI, KANAKAPURA ROAD,";
  const sAddr3 = styles.seller_address_line3 || "BANGALORE, Karnataka 560062, India";
  const sGst = !styles.seller_gstin || styles.seller_gstin === "29CTCPM1852L2ZC" ? "29CTCPM1851L1ZC" : styles.seller_gstin;
  const sEmail = styles.seller_email || "mamindustries19@gmail.com";
  const sWeb = styles.seller_web || "www.mamindustries.in";
  const sPhone = styles.seller_phone || "6381163159";
  const sOwner = styles.seller_owner || "Mari Muthu R";

  doc.text(sAddr1, 572.00, 68, { align: "right" });
  doc.text(sAddr2, 572.00, 78, { align: "right" });
  doc.text(sAddr3, 572.00, 88, { align: "right" });

  doc.setFont(fontFamily, "bold");
  doc.text(`GSTIN: ${sGst}`, 572.00, 98, { align: "right" });

  doc.setFont(fontFamily, "normal");
  doc.text(`Email: ${sEmail} | Web: ${sWeb}`, 572.00, 108, { align: "right" });

  const ownerName = q.signatory_name || sOwner;
  doc.text(`Mobile: ${sPhone} | Owner: ${ownerName}`, 572.00, 118, { align: "right" });

  // 2. Draw Outer Frame and Grid Lines (On top of the logo background!)
  doc.setDrawColor(lineColor);
  doc.setLineWidth(lineWidth);

  // Outer border box (x = 40.00, y = 160.80, width = 532.00, height = 457.56)
  doc.rect(40.00, 160.80, 532.00, 457.56);

  // Horizontal Grid Lines
  doc.line(40.00, 178.92, 572.00, 178.92); // Bottom of QUOTATION title
  doc.line(40.00, 254.76, 572.00, 254.76); // Bottom of customer details / top of table header
  doc.line(40.00, 268.68, 572.00, 268.68); // Bottom of table header
  doc.line(40.00, 421.20, 572.00, 421.20); // Bottom of table body / top of totals
  doc.line(40.00, 482.28, 572.00, 482.28); // Bottom of totals / top of words
  doc.line(40.00, 522.36, 572.00, 522.36); // Bottom of words / top of terms
  doc.line(40.00, 578.04, 572.00, 578.04); // Bottom of terms / top of signatory

  // Dynamic Column Sizing Classic
  const activeColsClassic = [
    { id: "sl_no", width: 40.00, label: styles.col_sl_no_label || "SL No" },
    { id: "description", width: 0, label: styles.col_description_label || "Description of Goods" },
    { id: "qty", width: styles.show_qty !== false ? 34.00 : 0, label: styles.col_qty_label || "QTY" },
    { id: "unit", width: styles.show_unit !== false ? 36.00 : 0, label: styles.col_unit_label || "UOM" },
    { id: "rate", width: styles.show_rate !== false ? 77.00 : 0, label: styles.col_rate_label || "Rate" },
    { id: "amount", width: styles.show_amount !== false ? 69.00 : 0, label: styles.col_amount_label || "Amount" }
  ];
  const totalWidthClassic = 532.00; // 572.00 - 40.00
  const sumOthersClassic = activeColsClassic.reduce((sum, col) => col.id !== "description" ? sum + col.width : sum, 0);
  activeColsClassic[1].width = totalWidthClassic - sumOthersClassic;

  let currentX = 40.00;
  const colCoordsClassic: Record<string, { start: number, end: number, width: number, label: string }> = {};
  activeColsClassic.forEach(col => {
    if (col.width > 0 || col.id === "description") {
      colCoordsClassic[col.id] = {
        start: currentX,
        end: currentX + col.width,
        width: col.width,
        label: col.label
      };
      currentX += col.width;
    }
  });

  // Vertical Grid Lines
  if (colCoordsClassic.sl_no) doc.line(colCoordsClassic.sl_no.end, 254.76, colCoordsClassic.sl_no.end, 421.20);
  if (colCoordsClassic.description) doc.line(colCoordsClassic.description.end, 254.76, colCoordsClassic.description.end, 421.20);
  if (colCoordsClassic.qty) doc.line(colCoordsClassic.qty.end, 254.76, colCoordsClassic.qty.end, 421.20);
  if (colCoordsClassic.unit) doc.line(colCoordsClassic.unit.end, 254.76, colCoordsClassic.unit.end, 421.20);
  if (colCoordsClassic.rate) doc.line(colCoordsClassic.rate.end, 254.76, colCoordsClassic.rate.end, 482.28);

  // Customer details block (remain fixed at default boundary coordinates)
  doc.line(80.00, 178.92, 80.00, 254.76);
  doc.line(356.00, 178.92, 356.00, 254.76);
  doc.line(356.00, 195.84, 572.00, 195.84);
  doc.line(356.00, 238.20, 572.00, 238.20);
  doc.line(356.00, 522.36, 356.00, 578.04);

  // 3. Centered Title
  const docTitle = q.document_title || "QUOTATION";
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(14);
  doc.setTextColor(primaryColor);
  doc.text(docTitle, 306.00, 172.5, { align: "center" });
  doc.setTextColor(textColor);

  // 4. Customer Details (Left Box)
  doc.setFont(fontFamily, "normal");
  doc.setFontSize(10);
  doc.text("To,     ", 52.00, 191.04);

  doc.setFont(fontFamily, "bold");
  doc.setFontSize(11);
  const custCompany = q.customer_company || q.customer_name;
  doc.text(custCompany, 83.00, 192.60);

  doc.setFont(fontFamily, "normal");
  doc.setFontSize(10);
  const addrLines: string[] = [];
  if (q.customer_address) {
    const splitAddr = doc.splitTextToSize(q.customer_address, 260);
    addrLines.push(...splitAddr);
  }
  if (q.customer_gst) {
    addrLines.push(`GSTIN: ${q.customer_gst}`);
  }
  addrLines.forEach((line, i) => {
    doc.text(line, 83.00, 220.80 + (i * 14.76));
  });

  // 5. Metadata Block (Right Box)
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(10);
  const classicNumLabel = (styles.quotation_no_label || "Quotation No") + ": ";
  doc.text(classicNumLabel, 361.00, 191.76);
  const quoNoWidth = doc.getTextWidth(classicNumLabel);
  doc.setFont(fontFamily, "normal");
  doc.text(q.quotation_number || "", 361.00 + quoNoWidth, 191.76);

  doc.setFont(fontFamily, "bold");
  doc.text("Date : ", 361.00, 221.40);
  const dateWidth = doc.getTextWidth("Date : ");
  doc.setFont(fontFamily, "normal");
  doc.text(styles.date_override || fmtDate(q.created_at), 361.00 + dateWidth, 221.40);

  doc.setFont(fontFamily, "bold");
  doc.text("Ref: ", 361.00, 250.68);
  const refWidth = doc.getTextWidth("Ref: ");
  doc.setFont(fontFamily, "normal");
  doc.text(q.po_number || "", 361.00 + refWidth, 250.68);

  // 6. Table Headers
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(10);
  const headerY = 266.28;
  
  if (colCoordsClassic.sl_no) doc.text(colCoordsClassic.sl_no.label, colCoordsClassic.sl_no.start + colCoordsClassic.sl_no.width / 2, headerY, { align: "center" });
  if (colCoordsClassic.description) doc.text(colCoordsClassic.description.label, colCoordsClassic.description.start + 4, headerY);
  if (colCoordsClassic.qty) doc.text(colCoordsClassic.qty.label, colCoordsClassic.qty.start + colCoordsClassic.qty.width / 2, headerY, { align: "center" });
  if (colCoordsClassic.unit) doc.text(colCoordsClassic.unit.label, colCoordsClassic.unit.start + colCoordsClassic.unit.width / 2, headerY, { align: "center" });
  if (colCoordsClassic.rate) doc.text(colCoordsClassic.rate.label, colCoordsClassic.rate.end - 5, headerY, { align: "right" });
  if (colCoordsClassic.amount) doc.text(colCoordsClassic.amount.label, colCoordsClassic.amount.end - 6, headerY, { align: "right" });

  // 7. Table Line Items
  let itemY = 282;
  doc.setFont(fontFamily, "normal");
  doc.setFontSize(10);
  q.items.forEach((it, i) => {
    if (colCoordsClassic.sl_no) doc.text(String(i + 1), colCoordsClassic.sl_no.start + colCoordsClassic.sl_no.width / 2, itemY, { align: "center" });

    if (colCoordsClassic.description) {
      const descLines = doc.splitTextToSize(it.description, colCoordsClassic.description.width - 8);
      doc.text(descLines, colCoordsClassic.description.start + 4, itemY);
      
      if (colCoordsClassic.qty) doc.text(String(it.quantity), colCoordsClassic.qty.start + colCoordsClassic.qty.width / 2, itemY, { align: "center" });
      if (colCoordsClassic.unit) doc.text(it.unit || "pcs", colCoordsClassic.unit.start + colCoordsClassic.unit.width / 2, itemY, { align: "center" });
      if (colCoordsClassic.rate) doc.text(Number(it.unit_price).toFixed(2), colCoordsClassic.rate.end - 5, itemY, { align: "right" });
      if (colCoordsClassic.amount) doc.text(Number(it.amount).toFixed(2), colCoordsClassic.amount.end - 6, itemY, { align: "right" });

      itemY += Math.max(descLines.length * 13, 15);
    }
  });

  // 8. Totals Section
  const sgstAmount = q.gst_amount / 2;
  const cgstAmount = q.gst_amount / 2;
  const finalTotal = Math.round(q.grand_total);
  
  const rightAlignValX = colCoordsClassic.amount ? colCoordsClassic.amount.end - 6 : 566.00;
  const rightAlignLabelX = colCoordsClassic.amount ? colCoordsClassic.amount.start - 5 : 498.00;

  // Sub Total
  doc.setFont(fontFamily, "normal");
  doc.setFontSize(10);
  doc.text("Sub Total", rightAlignLabelX, 433.68, { align: "right" });
  doc.text(q.subtotal.toFixed(2), rightAlignValX, 433.68, { align: "right" });

  // SGST
  doc.text(`SGST ${(q.gst_pct / 2)}%`, rightAlignLabelX, 448.80, { align: "right" });
  doc.text(sgstAmount.toFixed(2), rightAlignValX, 448.80, { align: "right" });

  // CGST
  doc.text(`CGST ${(q.gst_pct / 2)}%`, rightAlignLabelX, 463.92, { align: "right" });
  doc.text(cgstAmount.toFixed(2), rightAlignValX, 463.92, { align: "right" });

  // Grand Total
  doc.setFont(fontFamily, "bold");
  doc.text("Grand Total", rightAlignLabelX, 478.92, { align: "right" });
  doc.text(finalTotal.toFixed(2), rightAlignValX, 478.92, { align: "right" });

  // 9. Amount in Words
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(10);
  const wordsLabel = "Amount Chargeable in Rupees (in words) : ";
  doc.text(wordsLabel, 47.00, 498.96);
  const wordsLabelWidth = doc.getTextWidth(wordsLabel);

  doc.setFont(fontFamily, "normal");
  const wordsValText = numberToWords(finalTotal);
  const wordsLines = doc.splitTextToSize(wordsValText, 540 - wordsLabelWidth);
  doc.text(wordsLines, 47.00 + wordsLabelWidth, 498.96);

  // 10. Terms Section (Left Footer Block)
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(9);
  doc.text("TERMS:", 47.00, 533.64);
  doc.setFont(fontFamily, "normal");

  const termsList = q.terms ? q.terms.split("\n") : [
    "Delivery: 25 to 30 days",
    "Quotation valid : 20 Days",
    "Payment Terms: 50% Advance 50% remaining delivery"
  ];
  termsList.forEach((term, index) => {
    doc.text(term, 47.00, 547.56 + (index * 12));
  });

  // 12. Notes Section (Beside Terms Box)
  if (q.notes) {
    doc.setFont(fontFamily, "bold");
    doc.setFontSize(9);
    doc.text("NOTES:", 362.00, 533.64);
    doc.setFont(fontFamily, "normal");
    doc.setFontSize(8.5);
    const notesLines = doc.splitTextToSize(q.notes, 200);
    notesLines.forEach((line: string, index: number) => {
      doc.text(line, 362.00, 545.56 + (index * 11));
    });
  }

  // 11. Signatory Block (Center of page bottom)
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(10);
  const sigCompanyClass = q.signatory_company || "For MAM Industries";
  doc.setTextColor(primaryColor);
  doc.text(sigCompanyClass, 306.00, 594.48, { align: "center" });
  doc.setTextColor(textColor);

  if (q.print_seal) {
    try {
      doc.addImage(SEAL_BASE64, 'PNG', 281.00, 582.00, 50.00, 49.00);
    } catch (e) {
      console.error("Failed to add seal image in classic PDF", e);
    }
  }

  doc.setFont(fontFamily, "normal");
  const sigNameClass = q.signatory_name || "Muthu";
  doc.text(sigNameClass, 306.00, 615.0, { align: "center" });

  if (q.preview) {
    return doc;
  }
  doc.save(`${q.quotation_number}.pdf`);
}

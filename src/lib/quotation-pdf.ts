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
  const cgstPct = styles.cgst_pct !== undefined ? Number(styles.cgst_pct) : (q.gst_pct !== undefined ? Number(q.gst_pct) / 2 : 9);
  const sgstPct = styles.sgst_pct !== undefined ? Number(styles.sgst_pct) : (q.gst_pct !== undefined ? Number(q.gst_pct) / 2 : 9);
  const igstPct = styles.igst_pct !== undefined ? Number(styles.igst_pct) : 0;
  const fontFamily = styles.font_family || "helvetica";
  const primaryColor = styles.primary_color || "#000000";
  const textColor = styles.text_color || "#000000";
  const lineColor = styles.line_color || "#000000";
  const lineWidth = Number(styles.line_width) !== undefined && !isNaN(Number(styles.line_width)) ? Number(styles.line_width) : 0.8;

  const doc = new jsPDF({ unit: "pt", format: "letter" });
  doc.setDrawColor(lineColor);
  doc.setLineWidth(lineWidth);

  // Column Setup
  const activeCols = [
    { id: "sl_no", width: 42.84, label: styles.col_sl_no_label || "SL No" },
    { id: "description", width: 0, label: styles.col_description_label || "Description of Goods" },
    { id: "hsn", width: styles.show_hsn !== false ? 47.04 : 0, label: styles.col_hsn_label || "SAC" },
    { id: "rate", width: styles.show_rate !== false ? 56.76 : 0, label: styles.col_rate_label || "UNIT RATE" },
    { id: "qty", width: styles.show_qty !== false ? 39.96 : 0, label: styles.col_qty_label || "QTY" },
    { id: "unit", width: styles.show_unit !== false ? 37.20 : 0, label: styles.col_unit_label || "Per" },
    { id: "amount", width: styles.show_amount !== false ? 62.52 : 0, label: styles.col_amount_label || "Amount" }
  ];
  const totalWidth = 505.80;
  const sumOthers = activeCols.reduce((sum, col) => col.id !== "description" ? sum + col.width : sum, 0);
  activeCols[1].width = totalWidth - sumOthers;

  let currentX = 50.52;
  const colCoords: Record<string, { start: number, end: number, width: number, label: string }> = {};
  activeCols.forEach(col => {
    if (col.width > 0 || col.id === "description") {
      colCoords[col.id] = { start: currentX, end: currentX + col.width, width: col.width, label: col.label };
      currentX += col.width;
    }
  });
  const bottomDividerX = colCoords.qty ? colCoords.qty.end : 456.60;

  const drawVerticalLines = (startY: number, endY: number) => {
    doc.line(50.52, startY, 50.52, endY);
    doc.line(556.32, startY, 556.32, endY);
    if (colCoords.sl_no) doc.line(colCoords.sl_no.end, startY, colCoords.sl_no.end, endY);
    if (colCoords.description) doc.line(colCoords.description.end, startY, colCoords.description.end, endY);
    if (colCoords.hsn) doc.line(colCoords.hsn.end, startY, colCoords.hsn.end, endY);
    if (colCoords.rate) doc.line(colCoords.rate.end, startY, colCoords.rate.end, endY);
    doc.line(bottomDividerX, startY, bottomDividerX, endY);
    if (colCoords.unit) doc.line(colCoords.unit.end, startY, colCoords.unit.end, endY);
  };

  const drawPageHeader = (pageNumber: number) => {
    if (pageNumber > 1) {
      doc.setFontSize(9);
      doc.setFont(fontFamily, "normal");
      doc.text("Page " + pageNumber, 556.32, 40, { align: "right" });
      
      const startY = 50;
      const headerTextY = startY + 10;
      doc.setFont(fontFamily, "bold");
      doc.setFontSize(8);
      
      if (colCoords.sl_no) doc.text(colCoords.sl_no.label, colCoords.sl_no.start + colCoords.sl_no.width / 2, headerTextY, { align: "center" });
      if (colCoords.description) doc.text(colCoords.description.label, colCoords.description.start + 5, headerTextY);
      if (colCoords.hsn) doc.text(colCoords.hsn.label, colCoords.hsn.start + colCoords.hsn.width / 2, headerTextY, { align: "center" });
      if (colCoords.rate) doc.text(colCoords.rate.label, colCoords.rate.end - 5, headerTextY, { align: "right" });
      if (colCoords.qty) doc.text(colCoords.qty.label, colCoords.qty.start + colCoords.qty.width / 2, headerTextY, { align: "center" });
      if (colCoords.unit) doc.text(colCoords.unit.label, colCoords.unit.start + colCoords.unit.width / 2, headerTextY, { align: "center" });
      if (colCoords.amount) doc.text(colCoords.amount.label, colCoords.amount.end - 5, headerTextY, { align: "right" });
      
      doc.line(50.52, startY, 556.32, startY);
      doc.line(50.52, startY + 14.52, 556.32, startY + 14.52);
      
      return startY + 14.52;
    }

    // Page 1 Full Header Checkboxes
    const originalSelected = q.copy_type === "original";
    const duplicateSelected = q.copy_type === "duplicate";
    const transporterSelected = q.copy_type === "transporter";

    doc.rect(407.16, 129.36, 13.80, 8.88);
    doc.rect(454.08, 129.12, 14.16, 8.88);
    doc.rect(511.80, 129.48, 13.92, 8.88);
    doc.setFillColor(primaryColor);
    if (originalSelected) doc.rect(409.16, 131.36, 9.80, 4.88, "F");
    else if (duplicateSelected) doc.rect(456.08, 131.12, 10.16, 4.88, "F");
    else if (transporterSelected) doc.rect(513.80, 131.48, 9.92, 4.88, "F");

    doc.setFont(fontFamily, "normal");
    doc.setFontSize(7);
    doc.setTextColor(textColor);
    doc.text("ORIGINAL/DUPLICATE/TRANSPORTER", 398.88, 148);

    const logoToUse = q.logo_base64 || LOGO_BASE64;
    const logoX = Number(styles.logo_x) || 50.52;
    const logoY = Number(styles.logo_y) || 55.08;
    const logoWidth = Number(styles.logo_width) || 259.92;
    const logoHeight = Number(styles.logo_height) || 77.04;
    try { doc.addImage(logoToUse, 'PNG', logoX, logoY, logoWidth, logoHeight); } catch (e) {}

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
    doc.text("GSTIN: " + sGst, 556.32, 98, { align: "right" });
    doc.setFont(fontFamily, "normal");
    doc.text("Email: " + sEmail + " | Web: " + sWeb, 556.32, 108, { align: "right" });
    const ownerName = q.signatory_name || sOwner;
    doc.text("Mobile: " + sPhone + " | Owner: " + ownerName, 556.32, 118, { align: "right" });

    // Header Frame Dividers
    doc.line(50.52, 155.40, 556.32, 155.40);
    doc.line(50.52, 171.60, 556.32, 171.60);
    doc.line(50.52, 173.28, 556.32, 173.28);
    if (colCoords.sl_no) doc.line(colCoords.sl_no.end, 174.12, colCoords.sl_no.end, 293.16);
    doc.line(359.88, 174.12, 359.88, 293.16);
    doc.line(359.88, 189.48, 556.32, 189.48);
    doc.line(359.88, 205.92, 556.32, 205.92);
    doc.line(359.88, 219.84, 556.32, 219.84);
    doc.line(50.52, 233.76, 556.32, 233.76);
    doc.line(359.88, 250.20, 556.32, 250.20);
    doc.line(359.88, 264.72, 556.32, 264.72);
    doc.line(359.88, 278.64, 556.32, 278.64);

    const docTitle = q.document_title || (q.status === "approved" ? "TAX INVOICE" : "QUOTATION");
    doc.setFont(fontFamily, "bold");
    doc.setFontSize(11);
    doc.setTextColor(primaryColor);
    doc.text(docTitle, 303.42, 166.50, { align: "center" });
    doc.setTextColor(textColor);

    let yBilling = 182;
    doc.setFont(fontFamily, "bold");
    doc.setFontSize(7.5);
    doc.text("Bill To,", 55, yBilling);
    const billingLines = [];
    if (q.customer_company) {
      billingLines.push(q.customer_company);
      if (q.customer_name) billingLines.push(q.customer_name);
    } else if (q.customer_name) {
      billingLines.push(q.customer_name);
    }
    if (q.customer_address) billingLines.push(...doc.splitTextToSize(q.customer_address, 260));
    if (q.customer_gst) billingLines.push("GSTIN: " + q.customer_gst);
    const cleanBillingLines = billingLines.filter(line => line && String(line).trim() !== "");
    cleanBillingLines.forEach((line, index) => {
      doc.setFont(fontFamily, index === 0 ? "bold" : "normal");
      doc.setFontSize(7.5);
      const billingNameX = colCoords.sl_no ? colCoords.sl_no.end + 4.64 : 98;
      doc.text(String(line), billingNameX, yBilling + (index * 8.5));
    });

    let yShipping = 241;
    doc.setFont(fontFamily, "bold");
    doc.setFontSize(7.5);
    doc.text("Ship To,", 55, yShipping);
    const shippingLines = [];
    const shipToName = q.ship_to_name || q.customer_name;
    const shipToCompany = q.ship_to_company || q.customer_company;
    const shipToAddress = q.ship_to_address || q.customer_address;
    const shipToGst = q.ship_to_gst || q.customer_gst;
    if (shipToCompany) {
      shippingLines.push(shipToCompany);
      if (shipToName) shippingLines.push(shipToName);
    } else if (shipToName) {
      shippingLines.push(shipToName);
    }
    if (shipToAddress) shippingLines.push(...doc.splitTextToSize(shipToAddress, 260));
    if (shipToGst) shippingLines.push("GSTIN: " + shipToGst);
    const cleanShippingLines = shippingLines.filter(line => line && String(line).trim() !== "");
    cleanShippingLines.forEach((line, index) => {
      doc.setFont(fontFamily, index === 0 ? "bold" : "normal");
      doc.setFontSize(7.5);
      const shippingNameX = colCoords.sl_no ? colCoords.sl_no.end + 4.64 : 98;
      doc.text(String(line), shippingNameX, yShipping + (index * 8.5));
    });

    const drawMetaRow = (label: string, value: string | undefined | null, yPos: number) => {
      doc.setFont(fontFamily, "bold");
      doc.setFontSize(8);
      if (label && label.trim() !== "") doc.text(label, 365, yPos);
      doc.setFont(fontFamily, "normal");
      if (value && String(value).trim() !== "") doc.text(String(value), 430, yPos);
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

    const startY = 293.16;
    const headerTextY = startY + 10;
    doc.setFont(fontFamily, "bold");
    doc.setFontSize(8);
    if (colCoords.sl_no) doc.text(colCoords.sl_no.label, colCoords.sl_no.start + colCoords.sl_no.width / 2, headerTextY, { align: "center" });
    if (colCoords.description) doc.text(colCoords.description.label, colCoords.description.start + 5, headerTextY);
    if (colCoords.hsn) doc.text(colCoords.hsn.label, colCoords.hsn.start + colCoords.hsn.width / 2, headerTextY, { align: "center" });
    if (colCoords.rate) doc.text(colCoords.rate.label, colCoords.rate.end - 5, headerTextY, { align: "right" });
    if (colCoords.qty) doc.text(colCoords.qty.label, colCoords.qty.start + colCoords.qty.width / 2, headerTextY, { align: "center" });
    if (colCoords.unit) doc.text(colCoords.unit.label, colCoords.unit.start + colCoords.unit.width / 2, headerTextY, { align: "center" });
    if (colCoords.amount) doc.text(colCoords.amount.label, colCoords.amount.end - 5, headerTextY, { align: "right" });
    doc.line(50.52, startY + 14.52, 556.32, startY + 14.52);

    return startY + 14.52;
  };

  // Group items into pages dynamically
  interface PageItem {
    item: any;
    index: number;
    descLines: string[];
    height: number;
  }

  const FOOTER_HEIGHT = 162.12; // total height of footer section (totals + terms + bank/seal)
  const PAGE_BOTTOM = 720.00;  // max usable Y on any page
  const PAGE1_HEADER_BOTTOM = 307.68; // below column header on page 1
  const PAGEN_HEADER_BOTTOM = 64.52;  // below column header on page 2+

  // Pre-compute all item heights
  const allPageItems: PageItem[] = q.items.map((it, idx) => {
    const descLines = doc.splitTextToSize(it.description || "", (colCoords.description?.width || 200) - 10);
    const itemHeight = Math.max(descLines.length * 10, 13);
    return { item: it, index: idx, descLines, height: itemHeight };
  });

  // Calculate total height of all items
  const totalItemsHeight = allPageItems.reduce((sum, pi) => sum + pi.height, 0);

  // Determine pages — fill pages with items, no footer consideration
  const pages: PageItem[][] = [[]];
  let currentPageIndex = 0;
  let currentY = PAGE1_HEADER_BOTTOM + 12;

  for (let i = 0; i < allPageItems.length; i++) {
    const pi = allPageItems[i];
    if (currentY + pi.height <= PAGE_BOTTOM || pages[currentPageIndex].length === 0) {
      pages[currentPageIndex].push(pi);
      currentY += pi.height;
    } else {
      currentPageIndex++;
      pages[currentPageIndex] = [pi];
      currentY = PAGEN_HEADER_BOTTOM + 12 + pi.height;
    }
  }

  // Helper: draws the entire footer section at the given fY
  const drawFooter = (fY: number) => {
    doc.line(50.52, fY + 14.52, 556.32, fY + 14.52);
    const totalsVerticalX = colCoords.amount ? colCoords.amount.start : 493.80;
    doc.line(totalsVerticalX, fY + 14.52, totalsVerticalX, fY + 70.20);
    if (colCoords.description) doc.line(colCoords.description.end, fY, colCoords.description.end, fY + 70.20);
    doc.line(50.52, fY + 70.20, 556.32, fY + 70.20);
    doc.line(50.52, fY + 82.20, 556.32, fY + 82.20);

    const rightAlignValX = colCoords.amount ? colCoords.amount.end - 5 : 551;
    const rightAlignLabelX = colCoords.amount ? colCoords.amount.start - 41.8 : 452;
    const middleAlignPerX = colCoords.unit ? colCoords.unit.start + colCoords.unit.width / 2 : 475.20;

    doc.setFont(fontFamily, "bold");
    doc.setFontSize(8);
    doc.text("TOTAL", rightAlignLabelX, fY + 8.72, { align: "right" });
    doc.text(q.subtotal.toFixed(2), rightAlignValX, fY + 8.72, { align: "right" });

    doc.text("Taxeble Value ", rightAlignLabelX, fY + 22.72, { align: "right" });
    const taxableVal = q.subtotal - q.discount_amount;
    doc.text(taxableVal.toFixed(2), rightAlignValX, fY + 22.72, { align: "right" });

    const cgstAmount = (taxableVal * cgstPct) / 100;
    const sgstAmount = (taxableVal * sgstPct) / 100;
    const igstAmount = (taxableVal * igstPct) / 100;

    const activeTaxes: { label: string; pct: number; amount: number }[] = [];
    if (sgstPct > 0) activeTaxes.push({ label: "ADD SGST", pct: sgstPct, amount: sgstAmount });
    if (cgstPct > 0) activeTaxes.push({ label: "ADD CGST", pct: cgstPct, amount: cgstAmount });
    if (igstPct > 0) activeTaxes.push({ label: "ADD IGST", pct: igstPct, amount: igstAmount });

    if (activeTaxes.length === 0) {
      activeTaxes.push({ label: "ADD SGST", pct: 0, amount: 0 });
      activeTaxes.push({ label: "ADD CGST", pct: 0, amount: 0 });
    }

    const finalTotal = Math.round(q.grand_total);

    if (activeTaxes.length <= 2) {
      const t1 = activeTaxes[0];
      doc.setFont(fontFamily, "normal");
      doc.text(t1.label, rightAlignLabelX, fY + 36.72, { align: "right" });
      doc.text(t1.pct + "%", middleAlignPerX, fY + 36.72, { align: "center" });
      doc.setFont(fontFamily, "bold");
      doc.text(t1.amount.toFixed(2), rightAlignValX, fY + 36.72, { align: "right" });

      const t2 = activeTaxes[1];
      if (t2) {
        doc.setFont(fontFamily, "normal");
        doc.text(t2.label, rightAlignLabelX, fY + 50.72, { align: "right" });
        doc.text(t2.pct + "%", middleAlignPerX, fY + 50.72, { align: "center" });
        doc.setFont(fontFamily, "bold");
        doc.text(t2.amount.toFixed(2), rightAlignValX, fY + 50.72, { align: "right" });
      }

      doc.setFont(fontFamily, "normal");
      doc.text("Round off", rightAlignLabelX, fY + 64.72, { align: "right" });
      const totalTaxAmount = activeTaxes.reduce((sum, t) => sum + t.amount, 0);
      const roundOff = finalTotal - (taxableVal + totalTaxAmount);
      doc.text(roundOff.toFixed(2), rightAlignValX, fY + 64.72, { align: "right" });
    } else {
      activeTaxes.forEach((t, i) => {
        const y = fY + 32.0 + (i * 10.0);
        doc.setFont(fontFamily, "normal");
        doc.text(t.label, rightAlignLabelX, y, { align: "right" });
        doc.text(t.pct + "%", middleAlignPerX, y, { align: "center" });
        doc.setFont(fontFamily, "bold");
        doc.text(t.amount.toFixed(2), rightAlignValX, y, { align: "right" });
      });

      doc.setFont(fontFamily, "normal");
      doc.text("Round off", rightAlignLabelX, fY + 62.0, { align: "right" });
      const totalTaxAmount = activeTaxes.reduce((sum, t) => sum + t.amount, 0);
      const roundOff = finalTotal - (taxableVal + totalTaxAmount);
      doc.text(roundOff.toFixed(2), rightAlignValX, fY + 62.0, { align: "right" });
    }

    doc.setFont(fontFamily, "bold");
    doc.text("Grand Total", rightAlignLabelX, fY + 77.22, { align: "right" });
    doc.text(finalTotal.toFixed(2), rightAlignValX, fY + 77.22, { align: "right" });

    doc.setFont(fontFamily, "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(0, 0, 0);
    doc.text("Terms & Conditions:", 55, fY + 8.72);
    doc.setFont(fontFamily, "normal");
    const termsVal = q.terms || "Delivery: 25 to 30 days\nQuotation valid : 20 Days\nPayment Terms: 50% Advance 50% remaining delivery";
    const termsLines = doc.splitTextToSize(termsVal, colCoords.description ? colCoords.description.end - 55 - 8 : 230);
    doc.text(termsLines, 55, fY + 24.72);

    // Connect the vertical line of the signature box directly to the grand total row
    doc.line(bottomDividerX, fY + 82.20, bottomDividerX, fY + 162.12);

    doc.setFont(fontFamily, "bold");
    doc.setFontSize(7);
    const labelText = "Amount Chargeble in Rupees (in words) : ";
    doc.text(labelText, 55, fY + 92.72);
    const labelWidth = doc.getTextWidth(labelText);
    doc.setFont(fontFamily, "normal");
    const wordsValText = numberToWords(finalTotal);
    const wordsLines = doc.splitTextToSize(wordsValText, 390 - labelWidth);
    doc.text(wordsLines, 55 + labelWidth, fY + 92.72);

    const sigCenterX = bottomDividerX + (556.32 - bottomDividerX) / 2;
    doc.setFont(fontFamily, "bold");
    const sigCompany = q.signatory_company || "For MAM INDUSTRIES";
    doc.setTextColor(primaryColor);
    doc.text(sigCompany, sigCenterX, fY + 92.72, { align: "center" });
    doc.setTextColor(textColor);
    if (q.print_seal) {
      try { doc.addImage(SEAL_BASE64, 'PNG', sigCenterX - 30.00, fY + 94.72, 60.00, 59.00); } catch (e) {}
    }
    doc.setFont(fontFamily, "normal");
    const sigName = q.signatory_name || "Authorised Signatory";
    doc.text(sigName, sigCenterX, fY + 154.72, { align: "center" });

    doc.setFont(fontFamily, "bold");
    const receivedByCenterX = colCoords.sl_no ? colCoords.sl_no.start + colCoords.sl_no.width / 2 : 71.94;
    doc.text("RECEIVED", receivedByCenterX, fY + 124.72, { align: "center" });
    doc.text("BY", receivedByCenterX, fY + 136.72, { align: "center" });

    const panDetailsStartX = colCoords.description ? colCoords.description.start + 4.64 : 98;
    doc.setFont(fontFamily, "normal");
    doc.text("Company's PAN: " + (q.company_pan || ""), panDetailsStartX, fY + 122.72);
    doc.text("Note:Please make cheques in favour of", panDetailsStartX, fY + 134.72);
    doc.setFont(fontFamily, "bold");
    doc.text('"' + (styles.seller_name || "MAM INDUSTRIES").toUpperCase() + '"', panDetailsStartX, fY + 146.72);

    const bankDetailsStartX = colCoords.description ? colCoords.description.end + 5.16 : 318;
    doc.setFont(fontFamily, "bold");
    doc.text("COMPANY BANK DETAILS", bankDetailsStartX, fY + 122.72);
    doc.setFont(fontFamily, "normal");
    doc.text("BANK NAME: " + (q.bank_name || "BANK OF INDIA"), bankDetailsStartX, fY + 132.72);
    doc.text("A/C NO : " + (q.bank_acc_no || ""), bankDetailsStartX, fY + 142.72);
    doc.text("BRANCH & IFSC: " + (q.bank_ifsc || ""), bankDetailsStartX, fY + 152.72);

    if (q.notes) {
      const notesY = fY + 175;
      doc.setFont(fontFamily, "bold");
      doc.setFontSize(8);
      doc.text("Notes:", 55, notesY);
      doc.setFont(fontFamily, "normal");
      doc.text(doc.splitTextToSize(q.notes, 500), 55, notesY + 11);
    }
  };

  // Render pages
  pages.forEach((pageItems, pIdx) => {
    const isFirstPage = pIdx === 0;
    const isLastItemPage = pIdx === pages.length - 1;
    const pageNum = pIdx + 1;

    if (!isFirstPage) {
      doc.addPage();
    }

    const pageStartY = drawPageHeader(pageNum);
    let itemY = pageStartY + 12;

    doc.setFont(fontFamily, "normal");
    pageItems.forEach((pIt) => {
      if (colCoords.sl_no) doc.text(String(pIt.index + 1), colCoords.sl_no.start + colCoords.sl_no.width / 2, itemY, { align: "center" });
      if (colCoords.description) {
        doc.text(pIt.descLines, colCoords.description.start + 5, itemY);
        if (colCoords.hsn && pIt.item.hsn_code) doc.text(String(pIt.item.hsn_code), colCoords.hsn.start + colCoords.hsn.width / 2, itemY, { align: "center" });
        if (colCoords.rate) doc.text(Number(pIt.item.unit_price).toFixed(2), colCoords.rate.end - 5, itemY, { align: "right" });
        if (colCoords.qty) doc.text(String(pIt.item.quantity), colCoords.qty.start + colCoords.qty.width / 2, itemY, { align: "center" });
        if (colCoords.unit) doc.text(pIt.item.unit || "pcs", colCoords.unit.start + colCoords.unit.width / 2, itemY, { align: "center" });
        if (colCoords.amount) doc.text(Number(pIt.item.amount).toFixed(2), colCoords.amount.end - 5, itemY, { align: "right" });
      }
      itemY += pIt.height;
    });

    const lastItemEndY = itemY;
    const fY = Math.max(lastItemEndY, pageStartY + 40);
    const footerFits = fY + FOOTER_HEIGHT <= PAGE_BOTTOM;

    // Table lines
    const tableBottomY = (isLastItemPage && footerFits) ? fY : PAGE_BOTTOM;
    const headerTopY = pageStartY - 14.52;
    doc.line(50.52, headerTopY, 556.32, headerTopY);
    drawVerticalLines(headerTopY, pageStartY);
    drawVerticalLines(pageStartY, tableBottomY);
    doc.line(50.52, tableBottomY, 556.32, tableBottomY);

    // Outer frame
    const frameTopY = isFirstPage ? 155.40 : 50.00;
    const frameBottomY = (isLastItemPage && footerFits) ? fY + FOOTER_HEIGHT : PAGE_BOTTOM;
    doc.rect(50.52, frameTopY, 505.80, frameBottomY - frameTopY);

    if (isLastItemPage) {
      if (footerFits) {
        // Footer fits on this page right after items
        drawFooter(fY);
      } else {
        // Footer goes on a new page
        doc.addPage();

        // Print only the page number at the top
        doc.setFontSize(9);
        doc.setFont(fontFamily, "normal");
        doc.text("Page " + (pageNum + 1), 556.32, 40, { align: "right" });

        const fYNew = 70.00;
        // Draw Outer Frame for the footer box
        doc.rect(50.52, fYNew, 505.80, FOOTER_HEIGHT);

        drawFooter(fYNew);
      }
    }
  });

  if (q.preview) return doc;
  doc.save(q.quotation_number + ".pdf");
}


export function generateClassicPDF(q: QuotationPDFData): jsPDF | void {
  const styles = typeof q.custom_styles === "string" ? JSON.parse(q.custom_styles) : (q.custom_styles || {});
  const cgstPct = styles.cgst_pct !== undefined ? Number(styles.cgst_pct) : (q.gst_pct !== undefined ? Number(q.gst_pct) / 2 : 9);
  const sgstPct = styles.sgst_pct !== undefined ? Number(styles.sgst_pct) : (q.gst_pct !== undefined ? Number(q.gst_pct) / 2 : 9);
  const igstPct = styles.igst_pct !== undefined ? Number(styles.igst_pct) : 0;
  const fontFamily = styles.font_family || "helvetica";
  const primaryColor = styles.primary_color || "#000000";
  const textColor = styles.text_color || "#000000";
  const lineColor = styles.line_color || "#000000";
  const lineWidth = Number(styles.line_width) !== undefined && !isNaN(Number(styles.line_width)) ? Number(styles.line_width) : 0.8;

  const doc = new jsPDF({ unit: "pt", format: "letter" });
  doc.setDrawColor(lineColor);
  doc.setLineWidth(lineWidth);

  // Column Setup Classic
  const activeColsClassic = [
    { id: "sl_no", width: 40.00, label: styles.col_sl_no_label || "SL No" },
    { id: "description", width: 0, label: styles.col_description_label || "Description of Goods" },
    { id: "qty", width: styles.show_qty !== false ? 34.00 : 0, label: styles.col_qty_label || "QTY" },
    { id: "unit", width: styles.show_unit !== false ? 36.00 : 0, label: styles.col_unit_label || "UOM" },
    { id: "rate", width: styles.show_rate !== false ? 77.00 : 0, label: styles.col_rate_label || "Rate" },
    { id: "amount", width: styles.show_amount !== false ? 69.00 : 0, label: styles.col_amount_label || "Amount" }
  ];
  const totalWidthClassic = 532.00;
  const sumOthersClassic = activeColsClassic.reduce((sum, col) => col.id !== "description" ? sum + col.width : sum, 0);
  activeColsClassic[1].width = totalWidthClassic - sumOthersClassic;

  let currentX = 40.00;
  const colCoordsClassic: Record<string, { start: number, end: number, width: number, label: string }> = {};
  activeColsClassic.forEach(col => {
    if (col.width > 0 || col.id === "description") {
      colCoordsClassic[col.id] = { start: currentX, end: currentX + col.width, width: col.width, label: col.label };
      currentX += col.width;
    }
  });

  const drawVerticalLines = (startY: number, endY: number) => {
    doc.line(40.00, startY, 40.00, endY);
    doc.line(572.00, startY, 572.00, endY);
    if (colCoordsClassic.sl_no) doc.line(colCoordsClassic.sl_no.end, startY, colCoordsClassic.sl_no.end, endY);
    if (colCoordsClassic.description) doc.line(colCoordsClassic.description.end, startY, colCoordsClassic.description.end, endY);
    if (colCoordsClassic.qty) doc.line(colCoordsClassic.qty.end, startY, colCoordsClassic.qty.end, endY);
    if (colCoordsClassic.unit) doc.line(colCoordsClassic.unit.end, startY, colCoordsClassic.unit.end, endY);
    if (colCoordsClassic.rate) doc.line(colCoordsClassic.rate.end, startY, colCoordsClassic.rate.end, endY);
  };

  const drawPageHeader = (pageNumber: number) => {
    if (pageNumber > 1) {
      doc.setFontSize(9);
      doc.setFont(fontFamily, "normal");
      doc.text("Page " + pageNumber, 572.00, 40, { align: "right" });
      const startY = 50;
      const headerTextY = startY + 13;
      doc.setFont(fontFamily, "bold");
      doc.setFontSize(8.5);
      
      if (colCoordsClassic.sl_no) doc.text(colCoordsClassic.sl_no.label, colCoordsClassic.sl_no.start + colCoordsClassic.sl_no.width / 2, headerTextY, { align: "center" });
      if (colCoordsClassic.description) doc.text(colCoordsClassic.description.label, colCoordsClassic.description.start + 4, headerTextY);
      if (colCoordsClassic.qty) doc.text(colCoordsClassic.qty.label, colCoordsClassic.qty.start + colCoordsClassic.qty.width / 2, headerTextY, { align: "center" });
      if (colCoordsClassic.unit) doc.text(colCoordsClassic.unit.label, colCoordsClassic.unit.start + colCoordsClassic.unit.width / 2, headerTextY, { align: "center" });
      if (colCoordsClassic.rate) doc.text(colCoordsClassic.rate.label, colCoordsClassic.rate.end - 5, headerTextY, { align: "right" });
      if (colCoordsClassic.amount) doc.text(colCoordsClassic.amount.label, colCoordsClassic.amount.end - 6, headerTextY, { align: "right" });
      
      doc.line(40.00, startY + 20, 572.00, startY + 20);
      return startY + 20;
    }

    // Page 1 Header
    const logoToUse = q.logo_base64 || LOGO_BASE64;
    const logoX = Number(styles.logo_x) || 40.00;
    const logoY = Number(styles.logo_y) || 56.50;
    const logoWidth = Number(styles.logo_width) || 320.00;
    const logoHeight = Number(styles.logo_height) || 95.00;
    try { doc.addImage(logoToUse, 'PNG', logoX, logoY, logoWidth, logoHeight); } catch (e) {}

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
    doc.text("GSTIN: " + sGst, 572.00, 98, { align: "right" });
    doc.setFont(fontFamily, "normal");
    doc.text("Email: " + sEmail + " | Web: " + sWeb, 572.00, 108, { align: "right" });
    const ownerName = q.signatory_name || sOwner;
    doc.text("Mobile: " + sPhone + " | Owner: " + ownerName, 572.00, 118, { align: "right" });

    doc.line(40.00, 142.36, 572.00, 142.36);
    doc.line(40.00, 178.92, 572.00, 178.92); // Bottom of title
    doc.line(40.00, 254.76, 572.00, 254.76); // Top of table header

    const docTitle = q.document_title || "QUOTATION";
    doc.setFont(fontFamily, "bold");
    doc.setFontSize(14);
    doc.setTextColor(primaryColor);
    doc.text(docTitle, 306.00, 164.00, { align: "center" });
    doc.setTextColor(textColor);

    doc.setFontSize(9);
    doc.text("To,", 43.00, 192.00);
    const toLines = [];
    if (q.customer_company) {
      toLines.push(q.customer_company);
      if (q.customer_name) toLines.push(q.customer_name);
    } else if (q.customer_name) {
      toLines.push(q.customer_name);
    }
    if (q.customer_address) toLines.push(...doc.splitTextToSize(q.customer_address, 250));
    if (q.customer_gst) toLines.push("GSTIN: " + q.customer_gst);
    const cleanToLines = toLines.filter(line => line && String(line).trim() !== "");
    cleanToLines.forEach((line, i) => {
      doc.setFont(fontFamily, i === 0 ? "bold" : "normal");
      doc.text(String(line), 83.00, 192.60 + (i * 12));
    });

    const numLabel = styles.quotation_no_label || "Quotation No";
    doc.setFont(fontFamily, "bold");
    doc.text(numLabel + ": ", 361.00, 191.76);
    const quoNoWidth = doc.getTextWidth(numLabel + ": ");
    doc.setFont(fontFamily, "normal");
    doc.text(q.quotation_number, 361.00 + quoNoWidth, 191.76);
    
    doc.setFont(fontFamily, "bold");
    doc.text("Date: ", 361.00, 210.00);
    const dateWidth = doc.getTextWidth("Date: ");
    doc.setFont(fontFamily, "normal");
    doc.text(styles.date_override || fmtDate(q.created_at), 361.00 + dateWidth, 210.00);
    
    doc.setFont(fontFamily, "bold");
    doc.text("Ref: ", 361.00, 228.00);
    const refWidth = doc.getTextWidth("Ref: ");
    doc.setFont(fontFamily, "normal");
    doc.text(q.po_number || "", 361.00 + refWidth, 228.00);

    // Header dividers
    doc.line(80.00, 178.92, 80.00, 254.76);
    doc.line(356.00, 178.92, 356.00, 254.76);
    doc.line(356.00, 195.84, 572.00, 195.84);
    doc.line(356.00, 238.20, 572.00, 238.20);

    const startY = 254.76;
    const headerTextY = startY + 10;
    doc.setFont(fontFamily, "bold");
    doc.setFontSize(8.5);
    if (colCoordsClassic.sl_no) doc.text(colCoordsClassic.sl_no.label, colCoordsClassic.sl_no.start + colCoordsClassic.sl_no.width / 2, headerTextY, { align: "center" });
    if (colCoordsClassic.description) doc.text(colCoordsClassic.description.label, colCoordsClassic.description.start + 4, headerTextY);
    if (colCoordsClassic.qty) doc.text(colCoordsClassic.qty.label, colCoordsClassic.qty.start + colCoordsClassic.qty.width / 2, headerTextY, { align: "center" });
    if (colCoordsClassic.unit) doc.text(colCoordsClassic.unit.label, colCoordsClassic.unit.start + colCoordsClassic.unit.width / 2, headerTextY, { align: "center" });
    if (colCoordsClassic.rate) doc.text(colCoordsClassic.rate.label, colCoordsClassic.rate.end - 5, headerTextY, { align: "right" });
    if (colCoordsClassic.amount) doc.text(colCoordsClassic.amount.label, colCoordsClassic.amount.end - 6, headerTextY, { align: "right" });
    doc.line(40.00, startY + 13.92, 572.00, startY + 13.92);

    return startY + 13.92;
  };

  // Group items into pages dynamically for classic
  interface PageItemClassic {
    item: any;
    index: number;
    descLines: string[];
    height: number;
  }

  const CLASSIC_FOOTER_HEIGHT = 197.16; // total footer height (totals + words + terms + signatory)
  const CLASSIC_PAGE_BOTTOM = 720.00;
  const CLASSIC_PAGE1_HEADER_BOTTOM = 268.68;
  const CLASSIC_PAGEN_HEADER_BOTTOM = 70.00;

  // Pre-compute all item heights
  const allClassicItems: PageItemClassic[] = q.items.map((it, idx) => {
    const descLines = doc.splitTextToSize(it.description || "", (colCoordsClassic.description?.width || 280) - 8);
    const itemHeight = Math.max(descLines.length * 12, 18);
    return { item: it, index: idx, descLines, height: itemHeight };
  });

  // Determine pages — fill pages with items, no footer consideration
  const pagesClassic: PageItemClassic[][] = [[]];
  let currentPageIndex = 0;
  let currentY = CLASSIC_PAGE1_HEADER_BOTTOM + 12;

  for (let i = 0; i < allClassicItems.length; i++) {
    const pi = allClassicItems[i];
    if (currentY + pi.height <= CLASSIC_PAGE_BOTTOM || pagesClassic[currentPageIndex].length === 0) {
      pagesClassic[currentPageIndex].push(pi);
      currentY += pi.height;
    } else {
      currentPageIndex++;
      pagesClassic[currentPageIndex] = [pi];
      currentY = CLASSIC_PAGEN_HEADER_BOTTOM + 15 + pi.height;
    }
  }

  // Helper: draws the entire classic footer section at the given fY
  const drawClassicFooter = (fY: number) => {
    // Totals divider and lines
    doc.line(372.00, fY, 372.00, fY + 61.08); // Right Totals boundary
    doc.line(504.00, fY, 504.00, fY + 61.08);
    doc.line(40.00, fY + 61.08, 572.00, fY + 61.08);
    doc.line(40.00, fY + 101.16, 572.00, fY + 101.16);
    doc.line(40.00, fY + 157.20, 572.00, fY + 157.20);
    doc.line(356.00, fY + 101.16, 356.00, fY + 157.20);

    const rightAlignValX = colCoordsClassic.amount ? colCoordsClassic.amount.end - 6 : 566.00;
    const rightAlignLabelX = colCoordsClassic.amount ? colCoordsClassic.amount.start - 5 : 498.00;
    const finalTotal = Math.round(q.grand_total);
    const taxableVal = q.subtotal - q.discount_amount;
    const cgstAmount = (taxableVal * cgstPct) / 100;
    const sgstAmount = (taxableVal * sgstPct) / 100;
    const igstAmount = (taxableVal * igstPct) / 100;

    const activeTaxes = [];
    if (sgstPct > 0) activeTaxes.push({ label: "SGST " + sgstPct + "%", amount: sgstAmount });
    if (cgstPct > 0) activeTaxes.push({ label: "CGST " + cgstPct + "%", amount: cgstAmount });
    if (igstPct > 0) activeTaxes.push({ label: "IGST " + igstPct + "%", amount: igstAmount });

    if (activeTaxes.length === 0) {
      activeTaxes.push({ label: "SGST 0%", amount: 0 });
      activeTaxes.push({ label: "CGST 0%", amount: 0 });
    }

    doc.setFont(fontFamily, "bold");
    doc.setFontSize(9);
    doc.text("Sub Total", rightAlignLabelX, fY + 12.48, { align: "right" });
    doc.text(q.subtotal.toFixed(2), rightAlignValX, fY + 12.48, { align: "right" });

    if (activeTaxes.length <= 2) {
      const t1 = activeTaxes[0];
      doc.setFont(fontFamily, "normal");
      doc.text(t1.label, rightAlignLabelX, fY + 27.60, { align: "right" });
      doc.text(t1.amount.toFixed(2), rightAlignValX, fY + 27.60, { align: "right" });

      const t2 = activeTaxes[1];
      if (t2) {
        doc.setFont(fontFamily, "normal");
        doc.text(t2.label, rightAlignLabelX, fY + 42.72, { align: "right" });
        doc.text(t2.amount.toFixed(2), rightAlignValX, fY + 42.72, { align: "right" });
      }
    } else {
      activeTaxes.forEach((t, i) => {
        const y = fY + 22.0 + (i * 11.5);
        doc.setFont(fontFamily, "normal");
        doc.text(t.label, rightAlignLabelX, y, { align: "right" });
        doc.text(t.amount.toFixed(2), rightAlignValX, y, { align: "right" });
      });
    }

    doc.setFont(fontFamily, "bold");
    doc.text("Grand Total", rightAlignLabelX, fY + 57.72, { align: "right" });
    doc.text(finalTotal.toFixed(2), rightAlignValX, fY + 57.72, { align: "right" });

    doc.setFont(fontFamily, "bold");
    doc.setFontSize(9);
    const wordsLabel = "Amount Chargeable in Rupees (in words) : ";
    doc.text(wordsLabel, 47.00, fY + 77.76);
    const wordsLabelWidth = doc.getTextWidth(wordsLabel);

    doc.setFont(fontFamily, "normal");
    const wordsValText = numberToWords(finalTotal);
    const wordsLines = doc.splitTextToSize(wordsValText, 540 - wordsLabelWidth);
    doc.text(wordsLines, 47.00 + wordsLabelWidth, fY + 77.76);

    doc.setFont(fontFamily, "bold");
    doc.text("TERMS:", 47.00, fY + 112.44);
    doc.setFont(fontFamily, "normal");
    const termsList = q.terms ? q.terms.split("\n") : [
      "Delivery: 25 to 30 days",
      "Quotation valid : 20 Days",
      "Payment Terms: 50% Advance 50% remaining delivery"
    ];
    termsList.forEach((term, index) => {
      doc.text(term, 47.00, fY + 126.36 + (index * 12));
    });

    if (q.notes) {
      doc.setFont(fontFamily, "bold");
      doc.text("NOTES:", 362.00, fY + 112.44);
      doc.setFont(fontFamily, "normal");
      doc.setFontSize(8.5);
      const notesLines = doc.splitTextToSize(q.notes, 200);
      notesLines.forEach((line: string, index: number) => {
        doc.text(line, 362.00, fY + 124.36 + (index * 11));
      });
    }

    // Signatory
    doc.setFont(fontFamily, "bold");
    doc.setFontSize(10);
    const sigCompanyClass = q.signatory_company || "For MAM Industries";
    doc.setTextColor(primaryColor);
    doc.text(sigCompanyClass, 306.00, fY + 173.28, { align: "center" });
    doc.setTextColor(textColor);
    if (q.print_seal) {
      try { doc.addImage(SEAL_BASE64, 'PNG', 281.00, fY + 160.80, 50.00, 49.00); } catch (e) {}
    }
    doc.setFont(fontFamily, "normal");
    const sigNameClass = q.signatory_name || "Muthu";
    doc.text(sigNameClass, 306.00, fY + 215.00, { align: "center" });
  };

  // Render pages for classic
  pagesClassic.forEach((pageItems, pIdx) => {
    const isFirstPage = pIdx === 0;
    const isLastItemPage = pIdx === pagesClassic.length - 1;
    const pageNum = pIdx + 1;

    if (!isFirstPage) {
      doc.addPage();
    }

    const pageStartY = drawPageHeader(pageNum);
    let itemY = pageStartY + 15;

    doc.setFont(fontFamily, "normal");
    doc.setFontSize(9);

    pageItems.forEach((pIt) => {
      if (colCoordsClassic.sl_no) doc.text(String(pIt.index + 1), colCoordsClassic.sl_no.start + colCoordsClassic.sl_no.width / 2, itemY, { align: "center" });
      doc.text(pIt.descLines, colCoordsClassic.description.start + 4, itemY);
      if (colCoordsClassic.qty) doc.text(String(pIt.item.quantity), colCoordsClassic.qty.start + colCoordsClassic.qty.width / 2, itemY, { align: "center" });
      if (colCoordsClassic.unit) doc.text(pIt.item.unit || "pcs", colCoordsClassic.unit.start + colCoordsClassic.unit.width / 2, itemY, { align: "center" });
      if (colCoordsClassic.rate) doc.text(Number(pIt.item.unit_price).toFixed(2), colCoordsClassic.rate.end - 5, itemY, { align: "right" });
      if (colCoordsClassic.amount) doc.text(Number(pIt.item.amount).toFixed(2), colCoordsClassic.amount.end - 6, itemY, { align: "right" });
      itemY += pIt.height;
    });

    const lastItemEndY = itemY;
    const fY = Math.max(lastItemEndY, pageStartY + 40);
    const footerFits = fY + CLASSIC_FOOTER_HEIGHT <= CLASSIC_PAGE_BOTTOM;

    // Table lines
    const tableBottomY = (isLastItemPage && footerFits) ? fY : CLASSIC_PAGE_BOTTOM;
    const headerTopY = isFirstPage ? pageStartY - 13.92 : pageStartY - 20.00;
    drawVerticalLines(headerTopY, pageStartY);
    drawVerticalLines(pageStartY, tableBottomY);
    doc.line(40.00, tableBottomY, 572.00, tableBottomY);

    // Outer frame
    const frameTopY = isFirstPage ? 142.36 : 50.00;
    const frameBottomY = (isLastItemPage && footerFits) ? fY + CLASSIC_FOOTER_HEIGHT : CLASSIC_PAGE_BOTTOM;
    doc.rect(40.00, frameTopY, 532.00, frameBottomY - frameTopY);

    if (isLastItemPage) {
      if (footerFits) {
        // Footer fits on this page right after items
        drawClassicFooter(fY);
      } else {
        // Footer goes on a new page
        doc.addPage();

        // Print only the page number at the top
        doc.setFontSize(9);
        doc.setFont(fontFamily, "normal");
        doc.text("Page " + (pageNum + 1), 572.00, 40, { align: "right" });

        const fYNew = 70.00;
        // Draw Outer Frame for the footer box
        doc.rect(40.00, fYNew, 532.00, CLASSIC_FOOTER_HEIGHT);

        drawClassicFooter(fYNew);
      }
    }
  });

  if (q.preview) return doc;
  doc.save(q.quotation_number + ".pdf");
}

import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { inr } from "@/lib/erp";
import { Plus, Trash2, ArrowLeft, Download, Save, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { generateQuotationPDF } from "@/lib/quotation-pdf";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Separator } from "@/components/ui/separator";

export const Route = createFileRoute("/_authenticated/quotations/$id")({
  head: () => ({ meta: [{ title: "Edit Quotation — MAM ERP" }] }),
  component: EditQuotationPage,
});

interface Item {
  description: string;
  hsn_code: string;
  quantity: number;
  unit: string;
  unit_price: number;
}

const defaultStyles = {
  primary_color: "#000000",
  text_color: "#000000",
  line_color: "#000000",
  line_width: 0.8,
  show_hsn: true,
  show_unit: true,
  show_rate: true,
  show_qty: true,
  show_amount: true,
  col_sl_no_label: "SL No",
  col_description_label: "Description of Goods",
  col_hsn_label: "SAC",
  col_qty_label: "QTY",
  col_unit_label: "Per",
  col_rate_label: "Rate",
  col_amount_label: "Amount",
  quotation_no_label: "QUOTATION No",
  logo_width: 260,
  logo_height: 77,
  logo_x: 50.52,
  logo_y: 55.08,
  font_family: "helvetica",
  seller_name: "MAM INDUSTRIES",
  seller_address_line1: "NO 113 7th MILE NAIDU LAYOUT,",
  seller_address_line2: "YELACHENAHALLI, KANAKAPURA ROAD,",
  seller_address_line3: "BANGALORE, Karnataka 560062, India",
  seller_gstin: "29CTCPM1851L1ZC",
  seller_email: "mamindustries19@gmail.com",
  seller_web: "www.mamindustries.in",
  seller_phone: "6381163159",
  seller_owner: "Mari Muthu R"
};

function EditQuotationPage() {
  const { id } = Route.useParams();

  const { data: quotation, isLoading: isQuotationLoading } = useQuery({
    queryKey: ["quotation", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quotations")
        .select("*")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const { data: quotationItems, isLoading: isItemsLoading } = useQuery({
    queryKey: ["quotation-items", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quotation_items")
        .select("*")
        .eq("quotation_id", id)
        .order("position");
      if (error) throw error;
      return data;
    },
  });

  if (isQuotationLoading || isItemsLoading) {
    return <div className="text-muted-foreground p-8 text-center animate-pulse">Loading quotation details…</div>;
  }

  if (!quotation) {
    return (
      <div className="p-8 text-center space-y-4">
        <div className="text-destructive font-semibold">Quotation not found</div>
        <Link to="/quotations" className="text-primary hover:underline inline-flex items-center gap-1">
          <ArrowLeft className="size-4" /> Back to quotations
        </Link>
      </div>
    );
  }

  return <EditQuotationForm quotation={quotation} initialItems={quotationItems || []} />;
}

function EditQuotationForm({ quotation, initialItems }: { quotation: any; initialItems: any[] }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [customerId, setCustomerId] = useState<string>(quotation.customer_id || "");
  const parsedStylesInit = quotation.custom_styles ? (typeof quotation.custom_styles === "string" ? JSON.parse(quotation.custom_styles) : quotation.custom_styles) : {};
  const hasCustomGstSplit = parsedStylesInit.cgst_pct !== undefined || parsedStylesInit.sgst_pct !== undefined || parsedStylesInit.igst_pct !== undefined;
  const initCgst = hasCustomGstSplit ? Number(parsedStylesInit.cgst_pct || 0) : Number(quotation.gst_pct || 18) / 2;
  const initSgst = hasCustomGstSplit ? Number(parsedStylesInit.sgst_pct || 0) : Number(quotation.gst_pct || 18) / 2;
  const initIgst = hasCustomGstSplit ? Number(parsedStylesInit.igst_pct || 0) : 0;

  const [form, setForm] = useState({
    quotation_number: quotation.quotation_number || "",
    customer_name: quotation.customer_name || "",
    customer_company: quotation.customer_company || "",
    customer_phone: quotation.customer_phone || "",
    customer_email: quotation.customer_email || "",
    customer_gst: quotation.customer_gst || "",
    customer_address: quotation.customer_address || "",
    discount_pct: Number(quotation.discount_pct || 0),
    cgst_pct: initCgst,
    sgst_pct: initSgst,
    igst_pct: initIgst,
    valid_until: quotation.valid_until || "",
    notes: quotation.notes || "",
    terms: quotation.terms || "",
    // Extra fields
    po_number: quotation.po_number || "",
    po_date: quotation.po_date || "",
    vehicle_no: quotation.vehicle_no || "",
    eway_no: quotation.eway_no || "",
    dc_no: quotation.dc_no || "",
    dc_date: quotation.dc_date || "",
    ship_to_name: quotation.ship_to_name || "",
    ship_to_company: quotation.ship_to_company || "",
    ship_to_address: quotation.ship_to_address || "",
    ship_to_gst: quotation.ship_to_gst || "",
    same_as_billing: !quotation.ship_to_address || (
      quotation.ship_to_name === quotation.customer_name &&
      quotation.ship_to_company === quotation.customer_company &&
      quotation.ship_to_address === quotation.customer_address &&
      quotation.ship_to_gst === quotation.customer_gst
    ),
    copy_type: "original" as "original" | "duplicate" | "transporter",
    bank_name: quotation.bank_name || "BANK OF INDIA",
    bank_acc_no: quotation.bank_acc_no || "896120110000159",
    bank_ifsc: quotation.bank_ifsc || "BKID0008961",
    company_pan: quotation.company_pan || "CTCPM1851L",
    document_title: quotation.document_title || "TAX INVOICE",
    pdf_format: (quotation.pdf_format || "standard") as "standard" | "classic",
    signatory_company: quotation.signatory_company || "For MAM Industries",
    signatory_name: quotation.signatory_name || "Mari Muthu R",
    print_seal: !!quotation.print_seal,
    logo_base64: quotation.logo_base64 || "",
    custom_styles: (() => {
      const s = quotation.custom_styles ? (typeof quotation.custom_styles === "string" ? JSON.parse(quotation.custom_styles) : quotation.custom_styles) : { ...defaultStyles };
      return s?.seller_gstin === "29CTCPM1852L2ZC" ? { ...s, seller_gstin: "29CTCPM1851L1ZC" } : s;
    })(),
  });

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("none");
  const [templateName, setTemplateName] = useState<string>("");
  const [previewUrl, setPreviewUrl] = useState<string>("");

  const { data: templates = [], refetch: refetchTemplates } = useQuery({
    queryKey: ["quotation-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quotation_templates")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const handleLoadTemplate = async (templateId: string) => {
    setSelectedTemplateId(templateId);
    if (!templateId || templateId === "none") return;
    const [{ data: t }, { data: itemsData }] = await Promise.all([
      supabase.from("quotation_templates").select("*").eq("id", templateId).single(),
      supabase.from("quotation_template_items").select("*").eq("template_id", templateId).order("position"),
    ]);
    if (t) {
      setForm((f) => ({
        ...f,
        document_title: t.document_title || "QUOTATION",
        pdf_format: (t.pdf_format || "standard") as "standard" | "classic",
        terms: t.terms || "",
        notes: t.notes || "",
        bank_name: t.bank_name || "BANK OF INDIA",
        bank_acc_no: t.bank_acc_no || "",
        bank_ifsc: t.bank_ifsc || "",
        company_pan: t.company_pan || "",
        signatory_company: t.signatory_company || "For MAM Industries",
        signatory_name: t.signatory_name || "Mari Muthu R",
        print_seal: t.print_seal ?? true,
        logo_base64: t.logo_base64 || "",
        custom_styles: (() => {
          const s = typeof t.custom_styles === "string" ? JSON.parse(t.custom_styles) : (t.custom_styles || { ...defaultStyles });
          return s?.seller_gstin === "29CTCPM1852L2ZC" ? { ...s, seller_gstin: "29CTCPM1851L1ZC" } : s;
        })(),
      }));
      if (itemsData && itemsData.length > 0) {
        setItems(
          itemsData.map((it) => ({
            description: it.description,
            hsn_code: it.hsn_code || "",
            quantity: Number(it.quantity) || 1,
            unit: it.unit || "pcs",
            unit_price: Number(it.unit_price) || 0,
          }))
        );
      }
      toast.success(`Loaded template: ${t.name}`);
    }
  };

  const handleSaveTemplate = async () => {
    if (!templateName.trim()) return;
    try {
      const { data: t, error: tErr } = await supabase
        .from("quotation_templates")
        .insert({
          name: templateName.trim(),
          document_title: form.document_title || null,
          pdf_format: form.pdf_format || "standard",
          terms: form.terms || null,
          notes: form.notes || null,
          bank_name: form.bank_name || null,
          bank_acc_no: form.bank_acc_no || null,
          bank_ifsc: form.bank_ifsc || null,
          company_pan: form.company_pan || null,
          signatory_company: form.signatory_company || null,
          signatory_name: form.signatory_name || null,
          print_seal: form.print_seal,
          logo_base64: form.logo_base64 || null,
          custom_styles: form.custom_styles,
        })
        .select()
        .single();
      if (tErr) throw tErr;
      const itemRows = items
        .filter((i) => i.description)
        .map((i, pos) => ({
          template_id: t.id,
          position: pos,
          description: i.description,
          hsn_code: i.hsn_code || null,
          quantity: i.quantity,
          unit: i.unit,
          unit_price: i.unit_price,
        }));
      if (itemRows.length > 0) {
        const { error: itErr } = await supabase.from("quotation_template_items").insert(itemRows);
        if (itErr) throw itErr;
      }
      toast.success(`Saved template: ${t.name}`);
      setTemplateName("");
      refetchTemplates();
    } catch (e: any) {
      toast.error(`Failed to save template: ${e.message}`);
    }
  };

  const handleDeleteTemplate = async () => {
    if (!selectedTemplateId || selectedTemplateId === "none") return;
    try {
      const { error } = await supabase
        .from("quotation_templates")
        .delete()
        .eq("id", selectedTemplateId);
      if (error) throw error;
      toast.success("Template deleted");
      setSelectedTemplateId("none");
      refetchTemplates();
    } catch (e: any) {
      toast.error(`Failed to delete template: ${e.message}`);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setForm((f) => ({
        ...f,
        logo_base64: reader.result as string,
      }));
      toast.success("Logo uploaded successfully");
    };
    reader.readAsDataURL(file);
  };

  const [items, setItems] = useState<Item[]>(
    initialItems.length > 0
      ? initialItems.map((it) => ({
          description: it.description || "",
          hsn_code: it.hsn_code || "",
          quantity: Number(it.quantity) || 0,
          unit: it.unit || "pcs",
          unit_price: Number(it.unit_price) || 0,
        }))
      : [{ description: "", hsn_code: "", quantity: 1, unit: "pcs", unit_price: 0 }]
  );

  const { data: customers = [] } = useQuery({
    queryKey: ["customers-min"],
    queryFn: async () =>
      (
        await supabase
          .from("customers")
          .select("id,company_name,contact_person,phone,email,gst_number,address")
      ).data ?? [],
  });

  useEffect(() => {
    if (customerId && customerId !== quotation.customer_id) {
      const c = customers.find((x: any) => x.id === customerId);
      if (c)
        setForm((f) => ({
          ...f,
          customer_name: c.contact_person || c.company_name,
          customer_company: c.company_name,
          customer_phone: c.phone || "",
          customer_email: c.email || "",
          customer_gst: c.gst_number || "",
          customer_address: c.address || "",
        }));
    }
  }, [customerId, customers, quotation.customer_id]);

  useEffect(() => {
    if (quotation) {
      setForm({
        quotation_number: quotation.quotation_number || "",
        customer_name: quotation.customer_name || "",
        customer_company: quotation.customer_company || "",
        customer_phone: quotation.customer_phone || "",
        customer_email: quotation.customer_email || "",
        customer_gst: quotation.customer_gst || "",
        customer_address: quotation.customer_address || "",
        discount_pct: Number(quotation.discount_pct || 0),
        cgst_pct: initCgst,
        sgst_pct: initSgst,
        igst_pct: initIgst,
        valid_until: quotation.valid_until || "",
        notes: quotation.notes || "",
        terms: quotation.terms || "",
        po_number: quotation.po_number || "",
        po_date: quotation.po_date || "",
        vehicle_no: quotation.vehicle_no || "",
        eway_no: quotation.eway_no || "",
        dc_no: quotation.dc_no || "",
        dc_date: quotation.dc_date || "",
        ship_to_name: quotation.ship_to_name || "",
        ship_to_company: quotation.ship_to_company || "",
        ship_to_address: quotation.ship_to_address || "",
        ship_to_gst: quotation.ship_to_gst || "",
        same_as_billing: !quotation.ship_to_address || (
          quotation.ship_to_name === quotation.customer_name &&
          quotation.ship_to_company === quotation.customer_company &&
          quotation.ship_to_address === quotation.customer_address &&
          quotation.ship_to_gst === quotation.customer_gst
        ),
        copy_type: "original",
        bank_name: quotation.bank_name || "BANK OF INDIA",
        bank_acc_no: quotation.bank_acc_no || "896120110000159",
        bank_ifsc: quotation.bank_ifsc || "BKID0008961",
        company_pan: quotation.company_pan || "CTCPM1851L",
        document_title: quotation.document_title || "TAX INVOICE",
        pdf_format: (quotation.pdf_format || "standard") as "standard" | "classic",
        signatory_company: quotation.signatory_company || "For MAM Industries",
        signatory_name: quotation.signatory_name || "Mari Muthu R",
        print_seal: !!quotation.print_seal,
        logo_base64: quotation.logo_base64 || "",
        custom_styles: (() => {
      const s = quotation.custom_styles ? (typeof quotation.custom_styles === "string" ? JSON.parse(quotation.custom_styles) : quotation.custom_styles) : { ...defaultStyles };
      return s?.seller_gstin === "29CTCPM1852L2ZC" ? { ...s, seller_gstin: "29CTCPM1851L1ZC" } : s;
    })(),
      });
      setCustomerId(quotation.customer_id || "");
    }
  }, [quotation]);

  useEffect(() => {
    if (initialItems && initialItems.length > 0) {
      setItems(
        initialItems.map((it) => ({
          description: it.description || "",
          hsn_code: it.hsn_code || "",
          quantity: Number(it.quantity) || 0,
          unit: it.unit || "pcs",
          unit_price: Number(it.unit_price) || 0,
        }))
      );
    }
  }, [initialItems]);

  const totals = useMemo(() => {
    const subtotal = items.reduce(
      (s, it) => s + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0),
      0
    );
    const discount_amount = (subtotal * Number(form.discount_pct || 0)) / 100;
    const after = subtotal - discount_amount;
    const cgst_amount = (after * Number(form.cgst_pct || 0)) / 100;
    const sgst_amount = (after * Number(form.sgst_pct || 0)) / 100;
    const igst_amount = (after * Number(form.igst_pct || 0)) / 100;
    const gst_amount = cgst_amount + sgst_amount + igst_amount;
    const grand_total = after + gst_amount;
    return { subtotal, discount_amount, gst_amount, grand_total, cgst_amount, sgst_amount, igst_amount };
  }, [items, form.discount_pct, form.cgst_pct, form.sgst_pct, form.igst_pct]);

  const save = useMutation({
    mutationFn: async (alsoDownload: boolean) => {
      if (!form.customer_name) throw new Error("Customer name is required");
      if (items.length === 0 || items.every((i) => !i.description))
        throw new Error("Add at least one line item");

      const updatePayload = {
        customer_id: customerId || null,
        quotation_number: form.quotation_number || null,
        customer_name: form.customer_name,
        customer_company: form.customer_company,
        customer_phone: form.customer_phone,
        customer_email: form.customer_email,
        customer_gst: form.customer_gst,
        customer_address: form.customer_address,
        subtotal: totals.subtotal,
        discount_pct: form.discount_pct,
        discount_amount: totals.discount_amount,
        gst_pct: Number(form.cgst_pct || 0) + Number(form.sgst_pct || 0) + Number(form.igst_pct || 0),
        gst_amount: totals.gst_amount,
        grand_total: totals.grand_total,
        notes: form.notes,
        terms: form.terms,
        valid_until: form.valid_until || null,
        po_number: form.po_number || null,
        po_date: form.po_date || null,
        vehicle_no: form.vehicle_no || null,
        eway_no: form.eway_no || null,
        dc_no: form.dc_no || null,
        dc_date: form.dc_date || null,
        ship_to_name: form.same_as_billing ? form.customer_name : form.ship_to_name || null,
        ship_to_company: form.same_as_billing ? form.customer_company : form.ship_to_company || null,
        ship_to_address: form.same_as_billing ? form.customer_address : form.ship_to_address || null,
        ship_to_gst: form.same_as_billing ? form.customer_gst : form.ship_to_gst || null,
        bank_name: form.bank_name || null,
        bank_acc_no: form.bank_acc_no || null,
        bank_ifsc: form.bank_ifsc || null,
        company_pan: form.company_pan || null,
        document_title: form.document_title || null,
        pdf_format: form.pdf_format || "standard",
        signatory_company: form.signatory_company || "For MAM Industries",
        signatory_name: form.signatory_name || "Mari Muthu R",
        print_seal: form.print_seal,
        logo_base64: form.logo_base64 || null,
        custom_styles: typeof form.custom_styles === "string" 
          ? JSON.stringify({ ...JSON.parse(form.custom_styles), cgst_pct: form.cgst_pct, sgst_pct: form.sgst_pct, igst_pct: form.igst_pct })
          : { ...form.custom_styles, cgst_pct: form.cgst_pct, sgst_pct: form.sgst_pct, igst_pct: form.igst_pct },
        updated_at: new Date().toISOString(),
      };

      const { data: q, error } = await supabase
        .from("quotations")
        .update(updatePayload as any)
        .eq("id", quotation.id)
        .select()
        .single();
      if (error) throw error;

      // Delete existing line items
      const { error: delErr } = await supabase
        .from("quotation_items")
        .delete()
        .eq("quotation_id", quotation.id);
      if (delErr) throw delErr;

      // Insert new line items
      const itemRows = items
        .filter((i) => i.description)
        .map((i, pos) => ({
          quotation_id: q.id,
          position: pos,
          description: i.description,
          hsn_code: i.hsn_code || null,
          quantity: i.quantity,
          unit: i.unit,
          unit_price: i.unit_price,
          amount: (Number(i.quantity) || 0) * (Number(i.unit_price) || 0),
        }));
      const { error: itErr } = await supabase.from("quotation_items").insert(itemRows);
      if (itErr) throw itErr;

      if (alsoDownload) {
        generateQuotationPDF({ ...(q as any), items: itemRows, copy_type: form.copy_type } as any);
      }
      return q;
    },
    onSuccess: () => {
      toast.success("Quotation updated");
      qc.invalidateQueries({ queryKey: ["quotations"] });
      qc.invalidateQueries({ queryKey: ["quotation", quotation.id] });
      qc.invalidateQueries({ queryKey: ["quotation-items", quotation.id] });
      navigate({ to: "/quotations" });
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Debounced Live Preview Generation
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const doc = generateQuotationPDF({
          quotation_number: form.quotation_number || quotation.quotation_number,
          customer_name: form.customer_name || "Customer Name",
          customer_company: form.customer_company,
          customer_phone: form.customer_phone,
          customer_email: form.customer_email,
          customer_gst: form.customer_gst,
          customer_address: form.customer_address,
          created_at: quotation.created_at,
          valid_until: form.valid_until,
          notes: form.notes,
          terms: form.terms,
          subtotal: totals.subtotal,
          discount_amount: totals.discount_amount,
          discount_pct: form.discount_pct,
          gst_pct: Number(form.cgst_pct || 0) + Number(form.sgst_pct || 0) + Number(form.igst_pct || 0),
          gst_amount: totals.gst_amount,
          grand_total: totals.grand_total,
          items: items.map(it => ({
            description: it.description || "Line item description",
            hsn_code: it.hsn_code,
            quantity: Number(it.quantity) || 1,
            unit: it.unit || "pcs",
            unit_price: Number(it.unit_price) || 0,
            amount: (Number(it.quantity) || 1) * (Number(it.unit_price) || 0)
          })),
          po_number: form.po_number,
          po_date: form.po_date,
          vehicle_no: form.vehicle_no,
          eway_no: form.eway_no,
          dc_no: form.dc_no,
          dc_date: form.dc_date,
          ship_to_name: form.same_as_billing ? form.customer_name : form.ship_to_name,
          ship_to_company: form.same_as_billing ? form.customer_company : form.ship_to_company,
          ship_to_address: form.same_as_billing ? form.customer_address : form.ship_to_address,
          ship_to_gst: form.same_as_billing ? form.customer_gst : form.ship_to_gst,
          copy_type: form.copy_type,
          bank_name: form.bank_name,
          bank_acc_no: form.bank_acc_no,
          bank_ifsc: form.bank_ifsc,
          company_pan: form.company_pan,
          document_title: form.document_title,
          pdf_format: form.pdf_format,
          signatory_company: form.signatory_company,
          signatory_name: form.signatory_name,
          print_seal: form.print_seal,
          logo_base64: form.logo_base64,
          custom_styles: typeof form.custom_styles === "string"
            ? JSON.stringify({ ...JSON.parse(form.custom_styles), cgst_pct: form.cgst_pct, sgst_pct: form.sgst_pct, igst_pct: form.igst_pct })
            : { ...form.custom_styles, cgst_pct: form.cgst_pct, sgst_pct: form.sgst_pct, igst_pct: form.igst_pct },
          preview: true
        } as any);

        if (doc) {
          const blob = doc.output("blob");
          const url = URL.createObjectURL(blob);
          setPreviewUrl(prev => {
            if (prev) URL.revokeObjectURL(prev);
            return url;
          });
        }
      } catch (err) {
        console.error("Preview generation failed", err);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [form, items, totals, quotation.created_at]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  return (
    <div className="space-y-5 max-w-[95vw] mx-auto">
      <div>
        <Link
          to="/quotations"
          className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-3" /> Back
        </Link>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight mt-1">Edit Quotation</h1>
      </div>

      {/* Top Grid: Customizer next to Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Side: Customizer Controls (Billing, Template, and Accordion only) */}
        <div className="xl:col-span-7 space-y-4">
          <div className="panel p-5 space-y-4">
            <div className="flex items-end gap-3 flex-wrap">
              <div className="flex-1 min-w-[200px]">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Load from Template</Label>
                <Select value={selectedTemplateId} onValueChange={handleLoadTemplate}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="— Select a template to populate fields —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None (Start Empty)</SelectItem>
                    {templates.map((t: any) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {selectedTemplateId && selectedTemplateId !== "none" && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleDeleteTemplate}
                  title="Delete template"
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
          </div>

          <div className="panel p-5 space-y-4">
            <h2 className="font-display font-semibold">Customer (Billing Details)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="md:col-span-2">
                <Label>Select existing customer (optional)</Label>
                <Select value={customerId} onValueChange={setCustomerId}>
                  <SelectTrigger>
                    <SelectValue placeholder="— Manual entry —" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.company_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Contact name *</Label>
                <Input
                  value={form.customer_name}
                  onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                />
              </div>
              <div>
                <Label>Company</Label>
                <Input
                  value={form.customer_company}
                  onChange={(e) => setForm({ ...form, customer_company: e.target.value })}
                />
              </div>
              <div>
                <Label>Phone</Label>
                <Input
                  value={form.customer_phone}
                  onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                />
              </div>
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.customer_email}
                  onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                />
              </div>
              <div>
                <Label>GST</Label>
                <Input
                  value={form.customer_gst}
                  onChange={(e) => setForm({ ...form, customer_gst: e.target.value })}
                />
              </div>
              <div>
                <Label>Valid until</Label>
                <Input
                  type="date"
                  value={form.valid_until}
                  onChange={(e) => setForm({ ...form, valid_until: e.target.value })}
                />
              </div>
              <div>
                <Label>Quotation Number (Manual Override)</Label>
                <Input
                  value={form.quotation_number}
                  onChange={(e) => setForm({ ...form, quotation_number: e.target.value })}
                  placeholder="e.g. MAM-2026-0001"
                />
              </div>
              <div>
                <Label>Date Override <span className="text-muted-foreground text-xs">(blank = auto)</span></Label>
                <Input
                  value={form.custom_styles.date_override || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      custom_styles: { ...form.custom_styles, date_override: e.target.value },
                    })
                  }
                  placeholder="e.g. 10 Aug 2026"
                />
              </div>
              <div className="md:col-span-2">
                <Label>Address</Label>
                <Textarea
                  rows={2}
                  value={form.customer_address}
                  onChange={(e) => setForm({ ...form, customer_address: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* PDF Customization Accordion */}
          <div className="space-y-2">
            <h3 className="font-display font-semibold text-sm text-muted-foreground uppercase tracking-wider">PDF Customization & Design</h3>
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="logo-customizer" className="panel px-4 py-1 border-none mb-2">
                <AccordionTrigger className="text-sm font-semibold hover:no-underline">Logo & Coordinates</AccordionTrigger>
                <AccordionContent className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <Label className="text-xs">Custom Logo Upload</Label>
                    <div className="flex gap-2 items-center">
                      <Input type="file" accept="image/*" onChange={handleLogoUpload} className="text-xs" />
                      {form.logo_base64 && (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => setForm({ ...form, logo_base64: "" })}
                        >
                          Clear
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-[10px]">Logo Width (pt)</Label>
                      <Input
                        type="number"
                        value={form.custom_styles.logo_width}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            custom_styles: { ...form.custom_styles, logo_width: Number(e.target.value) },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-[10px]">Logo Height (pt)</Label>
                      <Input
                        type="number"
                        value={form.custom_styles.logo_height}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            custom_styles: { ...form.custom_styles, logo_height: Number(e.target.value) },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-[10px]">Logo X (pt)</Label>
                      <Input
                        type="number"
                        value={form.custom_styles.logo_x}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            custom_styles: { ...form.custom_styles, logo_x: Number(e.target.value) },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-[10px]">Logo Y (pt)</Label>
                      <Input
                        type="number"
                        value={form.custom_styles.logo_y}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            custom_styles: { ...form.custom_styles, logo_y: Number(e.target.value) },
                          })
                        }
                      />
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="colors-customizer" className="panel px-4 py-1 border-none mb-2">
                <AccordionTrigger className="text-sm font-semibold hover:no-underline">Colors & Typography</AccordionTrigger>
                <AccordionContent className="space-y-4 pt-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Primary Accent Color</Label>
                      <div className="flex gap-2">
                        <Input
                          type="color"
                          className="w-10 p-0 h-8 cursor-pointer"
                          value={form.custom_styles.primary_color || "#000000"}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, primary_color: e.target.value },
                            })
                          }
                        />
                        <Input
                          type="text"
                          className="h-8 text-xs font-mono"
                          value={form.custom_styles.primary_color || "#000000"}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, primary_color: e.target.value },
                            })
                          }
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs">Body Text Color</Label>
                      <div className="flex gap-2">
                        <Input
                          type="color"
                          className="w-10 p-0 h-8 cursor-pointer"
                          value={form.custom_styles.text_color || "#000000"}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, text_color: e.target.value },
                            })
                          }
                        />
                        <Input
                          type="text"
                          className="h-8 text-xs font-mono"
                          value={form.custom_styles.text_color || "#000000"}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, text_color: e.target.value },
                            })
                          }
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs">Border & Grid Color</Label>
                      <div className="flex gap-2">
                        <Input
                          type="color"
                          className="w-10 p-0 h-8 cursor-pointer"
                          value={form.custom_styles.line_color || "#000000"}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, line_color: e.target.value },
                            })
                          }
                        />
                        <Input
                          type="text"
                          className="h-8 text-xs font-mono"
                          value={form.custom_styles.line_color || "#000000"}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, line_color: e.target.value },
                            })
                          }
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs">Font Family</Label>
                      <Select
                        value={form.custom_styles.font_family || "helvetica"}
                        onValueChange={(v) =>
                          setForm({
                            ...form,
                            custom_styles: { ...form.custom_styles, font_family: v },
                          })
                        }
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="helvetica">Helvetica (Standard)</SelectItem>
                          <SelectItem value="times">Times New Roman</SelectItem>
                          <SelectItem value="courier">Courier (Monospace)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-2">
                      <Label className="text-xs">Grid Line Thickness: {form.custom_styles.line_width || 0.8} pt</Label>
                      <input
                        type="range"
                        min="0.1"
                        max="3.0"
                        step="0.1"
                        className="w-full accent-primary h-1 bg-muted rounded-lg appearance-none cursor-pointer"
                        value={form.custom_styles.line_width || 0.8}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            custom_styles: { ...form.custom_styles, line_width: Number(e.target.value) },
                          })
                        }
                      />
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="seller-customizer" className="panel px-4 py-1 border-none mb-2">
                <AccordionTrigger className="text-sm font-semibold hover:no-underline">Custom Company/Seller Header Info</AccordionTrigger>
                <AccordionContent className="space-y-3 pt-2">
                  <div>
                    <Label className="text-xs">Seller Name</Label>
                    <Input
                      value={form.custom_styles.seller_name || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          custom_styles: { ...form.custom_styles, seller_name: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Address Line 1</Label>
                    <Input
                      value={form.custom_styles.seller_address_line1 || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          custom_styles: { ...form.custom_styles, seller_address_line1: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Address Line 2</Label>
                    <Input
                      value={form.custom_styles.seller_address_line2 || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          custom_styles: { ...form.custom_styles, seller_address_line2: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Address Line 3</Label>
                    <Input
                      value={form.custom_styles.seller_address_line3 || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          custom_styles: { ...form.custom_styles, seller_address_line3: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">GSTIN</Label>
                      <Input
                        value={form.custom_styles.seller_gstin || ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            custom_styles: { ...form.custom_styles, seller_gstin: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Owner Name</Label>
                      <Input
                        value={form.custom_styles.seller_owner || ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            custom_styles: { ...form.custom_styles, seller_owner: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Email</Label>
                      <Input
                        value={form.custom_styles.seller_email || ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            custom_styles: { ...form.custom_styles, seller_email: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Website</Label>
                      <Input
                        value={form.custom_styles.seller_web || ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            custom_styles: { ...form.custom_styles, seller_web: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="col-span-2">
                      <Label className="text-xs">Mobile</Label>
                      <Input
                        value={form.custom_styles.seller_phone || ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            custom_styles: { ...form.custom_styles, seller_phone: e.target.value },
                          })
                        }
                      />
                    </div>

                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="table-customizer" className="panel px-4 py-1 border-none mb-2">
                <AccordionTrigger className="text-sm font-semibold hover:no-underline">Hide Columns & Rename Headers</AccordionTrigger>
                <AccordionContent className="space-y-4 pt-2">
                  <div className="space-y-3">
                    <Label className="text-xs font-semibold text-muted-foreground uppercase">Column Visibility</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.custom_styles.show_hsn !== false}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, show_hsn: e.target.checked },
                            })
                          }
                          className="rounded border-border bg-black/20"
                        />
                        Show HSN/SAC
                      </label>
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.custom_styles.show_qty !== false}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, show_qty: e.target.checked },
                            })
                          }
                          className="rounded border-border bg-black/20"
                        />
                        Show QTY
                      </label>
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.custom_styles.show_unit !== false}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, show_unit: e.target.checked },
                            })
                          }
                          className="rounded border-border bg-black/20"
                        />
                        Show UOM (Per)
                      </label>
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.custom_styles.show_rate !== false}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, show_rate: e.target.checked },
                            })
                          }
                          className="rounded border-border bg-black/20"
                        />
                        Show Rate
                      </label>
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.custom_styles.show_amount !== false}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, show_amount: e.target.checked },
                            })
                          }
                          className="rounded border-border bg-black/20"
                        />
                        Show Amount
                      </label>
                    </div>

                    <Separator className="my-2" />

                    <Label className="text-xs font-semibold text-muted-foreground uppercase">Rename Table Headers</Label>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-[10px]">SL No Label</Label>
                        <Input
                          className="h-8 text-xs"
                          value={form.custom_styles.col_sl_no_label || ""}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, col_sl_no_label: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div>
                        <Label className="text-[10px]">Description Label</Label>
                        <Input
                          className="h-8 text-xs"
                          value={form.custom_styles.col_description_label || ""}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, col_description_label: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div>
                        <Label className="text-[10px]">HSN Label</Label>
                        <Input
                          className="h-8 text-xs"
                          value={form.custom_styles.col_hsn_label || ""}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, col_hsn_label: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div>
                        <Label className="text-[10px]">Qty Label</Label>
                        <Input
                          className="h-8 text-xs"
                          value={form.custom_styles.col_qty_label || ""}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, col_qty_label: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div>
                        <Label className="text-[10px]">Unit Label</Label>
                        <Input
                          className="h-8 text-xs"
                          value={form.custom_styles.col_unit_label || ""}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, col_unit_label: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div>
                        <Label className="text-[10px]">Rate Label</Label>
                        <Input
                          className="h-8 text-xs"
                          value={form.custom_styles.col_rate_label || ""}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, col_rate_label: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div className="col-span-2">
                        <Label className="text-[10px]">Amount Label</Label>
                        <Input
                          className="h-8 text-xs"
                          value={form.custom_styles.col_amount_label || ""}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, col_amount_label: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div className="col-span-2">
                        <Label className="text-[10px]">"Quotation No" Label (in PDF metadata)</Label>
                        <Input
                          className="h-8 text-xs"
                          value={form.custom_styles.quotation_no_label || ""}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              custom_styles: { ...form.custom_styles, quotation_no_label: e.target.value },
                            })
                          }
                          placeholder="e.g. QUOTATION No, INVOICE No, Estimate No"
                        />
                      </div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>

        {/* Right Side: Preview & Totals */}
        <div className="xl:col-span-5 space-y-4">
          <div className="panel p-5 space-y-3 self-start">
            <h2 className="font-display font-semibold">Totals & Settings</h2>
            <div className="space-y-2 text-sm">
              <Row label="Subtotal" value={inr(totals.subtotal)} />
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Discount %</span>
                <Input
                  type="number"
                  className="w-20 h-7 text-right"
                  value={form.discount_pct}
                  onChange={(e) => setForm({ ...form, discount_pct: Number(e.target.value) })}
                />
              </div>
              <Row label="Discount" value={`– ${inr(totals.discount_amount)}`} />
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">CGST %</span>
                <Input
                  type="number"
                  className="w-20 h-7 text-right"
                  value={form.cgst_pct}
                  onChange={(e) => setForm({ ...form, cgst_pct: Number(e.target.value) })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">SGST %</span>
                <Input
                  type="number"
                  className="w-20 h-7 text-right"
                  value={form.sgst_pct}
                  onChange={(e) => setForm({ ...form, sgst_pct: Number(e.target.value) })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">IGST %</span>
                <Input
                  type="number"
                  className="w-20 h-7 text-right"
                  value={form.igst_pct}
                  onChange={(e) => setForm({ ...form, igst_pct: Number(e.target.value) })}
                />
              </div>
              <Row label="GST" value={inr(totals.gst_amount)} />
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">PDF Template</span>
                <Select
                  value={form.pdf_format}
                  onValueChange={(v: any) => setForm({ ...form, pdf_format: v })}
                >
                  <SelectTrigger className="w-32 h-7 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="standard">Standard GST</SelectItem>
                    <SelectItem value="classic">Classic Simple</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Print Copy</span>
                <Select
                  value={form.copy_type}
                  onValueChange={(v: any) => setForm({ ...form, copy_type: v })}
                >
                  <SelectTrigger className="w-32 h-7 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="original">Original</SelectItem>
                    <SelectItem value="duplicate">Duplicate</SelectItem>
                    <SelectItem value="transporter">Transporter</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Print Seal Signature</span>
                <Select
                  value={form.print_seal ? "yes" : "no"}
                  onValueChange={(v: any) => setForm({ ...form, print_seal: v === "yes" })}
                >
                  <SelectTrigger className="w-32 h-7 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="yes">Yes</SelectItem>
                    <SelectItem value="no">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="pt-3 border-t border-border space-y-3">
                <div>
                  <Label htmlFor="templateName" className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                    Save as Template
                  </Label>
                  <div className="flex gap-2 mt-1">
                    <Input
                      id="templateName"
                      placeholder="Template Name..."
                      value={templateName}
                      onChange={(e) => setTemplateName(e.target.value)}
                      className="h-8 text-xs flex-1"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleSaveTemplate}
                      disabled={!templateName.trim()}
                      className="h-8 text-xs px-3"
                    >
                      Save
                    </Button>
                  </div>
                </div>
              </div>
            </div>
            <div className="pt-3 border-t border-border flex items-center justify-between">
              <span className="font-display font-bold">GRAND TOTAL</span>
              <span className="font-display text-xl font-bold text-gradient">
                {inr(totals.grand_total)}
              </span>
            </div>
          </div>

          {/* Sticky Iframe Preview */}
          <div className="sticky top-5 space-y-3">
            <div className="flex items-center justify-between panel px-4 py-2">
              <span className="font-semibold text-sm">Live PDF Preview</span>
              <span className="text-xs text-muted-foreground">Updates in real-time</span>
            </div>
            <div className="panel p-0 overflow-hidden bg-accent/20 aspect-[1/1.4] w-full flex items-center justify-center relative">
              {previewUrl ? (
                <iframe src={previewUrl} className="w-full h-full border-none absolute inset-0" title="Quotation PDF Preview" />
              ) : (
                <div className="text-center p-5 text-muted-foreground text-sm">
                  Generating preview...
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Full-width details and settings forms below the side-by-side grid */}
      <div className="space-y-5 mt-5">
        {/* Shipping Details */}
        <div className="panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold">Shipping Details</h2>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={form.same_as_billing}
                onChange={(e) => setForm({ ...form, same_as_billing: e.target.checked })}
                className="rounded border-border bg-black/20"
              />
              Same as billing info
            </label>
          </div>
          {!form.same_as_billing && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-fade-in-up">
              <div>
                <Label>Contact name</Label>
                <Input
                  value={form.ship_to_name}
                  onChange={(e) => setForm({ ...form, ship_to_name: e.target.value })}
                />
              </div>
              <div>
                <Label>Company</Label>
                <Input
                  value={form.ship_to_company}
                  onChange={(e) => setForm({ ...form, ship_to_company: e.target.value })}
                />
              </div>
              <div>
                <Label>GST</Label>
                <Input
                  value={form.ship_to_gst}
                  onChange={(e) => setForm({ ...form, ship_to_gst: e.target.value })}
                />
              </div>
              <div className="md:col-span-2">
                <Label>Address</Label>
                <Textarea
                  rows={2}
                  value={form.ship_to_address}
                  onChange={(e) => setForm({ ...form, ship_to_address: e.target.value })}
                />
              </div>
            </div>
          )}
        </div>

        {/* PO, Challan & Transport Details */}
        <div className="panel p-5 space-y-4">
          <h2 className="font-display font-semibold">PO, Challan & Transport Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label>PO Number / Reference No</Label>
              <Input
                value={form.po_number}
                onChange={(e) => setForm({ ...form, po_number: e.target.value })}
                placeholder="e.g. PO-12345"
              />
            </div>
            <div>
              <Label>PO Date</Label>
              <Input
                type="date"
                value={form.po_date}
                onChange={(e) => setForm({ ...form, po_date: e.target.value })}
              />
            </div>
            <div>
              <Label>Vehicle Number</Label>
              <Input
                value={form.vehicle_no}
                onChange={(e) => setForm({ ...form, vehicle_no: e.target.value })}
                placeholder="e.g. KA-51-AB-1234"
              />
            </div>
            <div>
              <Label>E-WAY Number</Label>
              <Input
                value={form.eway_no}
                onChange={(e) => setForm({ ...form, eway_no: e.target.value })}
                placeholder="e.g. 1213 1415 1617"
              />
            </div>
            <div>
              <Label>D.C. Number</Label>
              <Input
                value={form.dc_no}
                onChange={(e) => setForm({ ...form, dc_no: e.target.value })}
                placeholder="e.g. DC-789"
              />
            </div>
            <div>
              <Label>D.C. Date</Label>
              <Input
                type="date"
                value={form.dc_date}
                onChange={(e) => setForm({ ...form, dc_date: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Bank Details, PAN, Title & Signatory */}
        <div className="panel p-5 space-y-4">
          <h2 className="font-display font-semibold">Bank Details, PAN, Title & Signatory</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <Label>Select Bank Preset</Label>
              <Select
                value={form.bank_name === "BANK OF INDIA" ? "boi" : form.bank_name === "CITY UNION BANK" ? "cub" : "custom"}
                onValueChange={(val) => {
                  if (val === "boi") {
                    setForm(f => ({
                      ...f,
                      bank_name: "BANK OF INDIA",
                      bank_acc_no: "896120110000159",
                      bank_ifsc: "BKID0008961",
                      company_pan: "CTCPM1851L"
                    }));
                  } else if (val === "cub") {
                    setForm(f => ({
                      ...f,
                      bank_name: "CITY UNION BANK",
                      bank_acc_no: "510909010375080",
                      bank_ifsc: "CIUB0000640",
                      company_pan: "CTCPM1851L"
                    }));
                  } else {
                    setForm(f => ({
                      ...f,
                      bank_name: "",
                      bank_acc_no: "",
                      bank_ifsc: "",
                      company_pan: "CTCPM1851L"
                    }));
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="— Select a bank preset —" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="boi">Bank of India (A/C: 896120110000159)</SelectItem>
                  <SelectItem value="cub">City Union Bank (A/C: 510909010375080)</SelectItem>
                  <SelectItem value="custom">Custom / Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Document Title</Label>
              <Input
                value={form.document_title}
                onChange={(e) => setForm({ ...form, document_title: e.target.value })}
                placeholder="e.g. TAX INVOICE or QUOTATION"
              />
            </div>
            <div>
              <Label>Company PAN</Label>
              <Input
                value={form.company_pan}
                onChange={(e) => setForm({ ...form, company_pan: e.target.value })}
                placeholder="e.g. ABCDE1234F"
              />
            </div>
            <div>
              <Label>Signatory Company</Label>
              <Input
                value={form.signatory_company}
                onChange={(e) => setForm({ ...form, signatory_company: e.target.value })}
                placeholder="e.g. For MAM Industries"
              />
            </div>
            <div>
              <Label>Signatory Name</Label>
              <Input
                value={form.signatory_name}
                onChange={(e) => setForm({ ...form, signatory_name: e.target.value })}
                placeholder="e.g. Mari Muthu R"
              />
            </div>
            <div>
              <Label>Bank Name</Label>
              <Input
                value={form.bank_name}
                onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                placeholder="e.g. BANK OF INDIA"
              />
            </div>
            <div>
              <Label>Account Number</Label>
              <Input
                value={form.bank_acc_no}
                onChange={(e) => setForm({ ...form, bank_acc_no: e.target.value })}
                placeholder="e.g. 1234567890"
              />
            </div>
            <div className="md:col-span-2">
              <Label>Branch & IFSC Code</Label>
              <Input
                value={form.bank_ifsc}
                onChange={(e) => setForm({ ...form, bank_ifsc: e.target.value })}
                placeholder="e.g. JIGANI BRANCH - BKID0008400"
              />
            </div>
          </div>
        </div>

        {/* Line Items Card - Full Width */}
        <div className="panel p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold">Line Items</h2>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setItems([
                  ...items,
                  { description: "", hsn_code: "", quantity: 1, unit: "pcs", unit_price: 0 },
                ])
              }
            >
              <Plus className="size-4 mr-1" /> Add row
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-widest text-muted-foreground border-b border-border">
                  <th className="py-2 pr-2">Description</th>
                  <th className="py-2 pr-2 w-24">HSN</th>
                  <th className="py-2 pr-2 w-20">Qty</th>
                  <th className="py-2 pr-2 w-20">Unit</th>
                  <th className="py-2 pr-2 w-28 text-right">Rate</th>
                  <th className="py-2 pr-2 w-28 text-right">Amount</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, i) => {
                  const amount = (Number(it.quantity) || 0) * (Number(it.unit_price) || 0);
                  return (
                    <tr key={i} className="border-b border-border/50">
                      <td className="py-1 pr-2">
                        <Input
                          value={it.description}
                          onChange={(e) => {
                            const n = [...items];
                            n[i].description = e.target.value;
                            setItems(n);
                          }}
                          placeholder="e.g. 5mm MS laser cut – Pattern A"
                        />
                      </td>
                      <td className="py-1 pr-2">
                        <Input
                          value={it.hsn_code}
                          onChange={(e) => {
                            const n = [...items];
                            n[i].hsn_code = e.target.value;
                            setItems(n);
                          }}
                        />
                      </td>
                      <td className="py-1 pr-2">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={it.quantity}
                          onChange={(e) => {
                            const n = [...items];
                            n[i].quantity = Number(e.target.value);
                            setItems(n);
                          }}
                        />
                      </td>
                      <td className="py-1 pr-2">
                        <Input
                          value={it.unit}
                          onChange={(e) => {
                            const n = [...items];
                            n[i].unit = e.target.value;
                            setItems(n);
                          }}
                        />
                      </td>
                      <td className="py-1 pr-2">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          className="text-right"
                          value={it.unit_price}
                          onChange={(e) => {
                            const n = [...items];
                            n[i].unit_price = Number(e.target.value);
                            setItems(n);
                          }}
                        />
                      </td>
                      <td className="py-1 pr-2 text-right font-mono font-bold">{inr(amount)}</td>
                      <td>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setItems(items.filter((_, j) => j !== i))}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="panel p-5">
            <Label>Notes</Label>
            <Textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Internal notes shown on PDF"
            />
          </div>
          <div className="panel p-5">
            <Label>Terms (optional override)</Label>
            <Textarea
              rows={3}
              value={form.terms}
              onChange={(e) => setForm({ ...form, terms: e.target.value })}
              placeholder="Leave blank for default MAM Industries terms"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 sticky bottom-4 z-10 bg-background/80 backdrop-blur py-2 border-t border-border">
        <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate(true)}>
          <Download className="size-4 mr-1" /> Save & Download PDF
        </Button>
        <Button
          className="gradient-industrial"
          disabled={save.isPending}
          onClick={() => save.mutate(false)}
        >
          <Save className="size-4 mr-1" /> Save
        </Button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono">{value}</span>
    </div>
  );
}

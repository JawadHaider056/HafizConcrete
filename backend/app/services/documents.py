"""PDF / Excel / CSV generation (invoices, receipts, reports, full exports)."""
import csv
import io
from datetime import datetime
from zoneinfo import ZoneInfo

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

NAVY = colors.HexColor("#0f1b2d")
STEEL = colors.HexColor("#5b6b7f")
LIGHT = colors.HexColor("#eef1f5")
FACTORY = "HAFIZ CONCRETE"
PK = ZoneInfo("Asia/Karachi")


def _s(v):
    if v is None:
        return ""
    if isinstance(v, datetime):
        return v.strftime("%Y-%m-%d %H:%M")
    if isinstance(v, float):
        return f"{v:,.2f}"
    return str(v)


def to_csv(columns: list[str], rows: list[list]) -> bytes:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(columns)
    for r in rows:
        # guard against CSV/Excel formula injection from customer-supplied text
        w.writerow([("'" + c if isinstance(c, str) and c[:1] in ("=", "+", "-", "@") and not _numlike(c) else c) for c in r])
    return ("\ufeff" + buf.getvalue()).encode("utf-8")  # BOM so Excel reads UTF-8 (×, etc.)


def _numlike(c: str) -> bool:
    try:
        float(c.replace(",", "")); return True
    except ValueError:
        return False


def to_xlsx(title: str, columns: list[str], rows: list[list]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = title[:31]
    ws.append(columns)
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="0F1B2D")
        c.alignment = Alignment(vertical="center")
    for r in rows:
        ws.append([_xl(c) for c in r])
    for i, col in enumerate(columns, start=1):
        width = max([len(str(col))] + [len(_s(r[i - 1])) for r in rows[:200]]) + 2
        ws.column_dimensions[get_column_letter(i)].width = min(width, 50)
    ws.freeze_panes = "A2"
    out = io.BytesIO(); wb.save(out)
    return out.getvalue()


def _xl(v):
    if isinstance(v, datetime):
        return v.replace(tzinfo=None)
    if isinstance(v, str) and v[:1] in ("=", "+", "-", "@") and not _numlike(v):
        return "'" + v
    return v


def workbook_multi(sheets: dict[str, tuple[list[str], list[list]]]) -> bytes:
    wb = Workbook(); wb.remove(wb.active)
    for name, (cols, rows) in sheets.items():
        ws = wb.create_sheet(name[:31]); ws.append(cols)
        for c in ws[1]:
            c.font = Font(bold=True)
        for r in rows:
            ws.append([_xl(c) for c in r])
    out = io.BytesIO(); wb.save(out)
    return out.getvalue()


def _header(story, title, subtitle=None):
    st = getSampleStyleSheet()
    story.append(Paragraph(f'<font color="#0f1b2d"><b>{FACTORY}</b></font>', ParagraphStyle("b", fontSize=18, leading=22)))
    story.append(Paragraph(title, ParagraphStyle("t", fontSize=12, textColor=STEEL, leading=16)))
    if subtitle:
        story.append(Paragraph(subtitle, ParagraphStyle("s", fontSize=8, textColor=STEEL)))
    story.append(Spacer(1, 6 * mm))


def _esc(t):
    return str(t if t is not None else "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def table_pdf(title: str, columns: list[str], rows: list[list], subtitle: str | None = None) -> bytes:
    out = io.BytesIO()
    doc = SimpleDocTemplate(out, pagesize=landscape(A4), leftMargin=12 * mm, rightMargin=12 * mm,
                            topMargin=12 * mm, bottomMargin=12 * mm, title=title)
    story = []
    _header(story, title, subtitle or f"Generated {datetime.now(PK):%Y-%m-%d %H:%M}")
    cell = ParagraphStyle("c", fontSize=7.5, leading=9)
    data = [[Paragraph(f"<b>{_esc(c)}</b>", ParagraphStyle("h", fontSize=7.5, textColor=colors.white)) for c in columns]]
    for r in rows:
        data.append([Paragraph(_esc(_s(c)), cell) for c in r])
    t = Table(data, repeatRows=1)
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), NAVY), ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
                           ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#c9d0da")), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
    story.append(t)
    if not rows:
        story.append(Paragraph("No records.", getSampleStyleSheet()["Normal"]))
    doc.build(story)
    return out.getvalue()


def _kv_table(rows):
    t = Table(rows, colWidths=[45 * mm, 120 * mm])
    t.setStyle(TableStyle([("FONTSIZE", (0, 0), (-1, -1), 9), ("TEXTCOLOR", (0, 0), (0, -1), STEEL),
                           ("BOTTOMPADDING", (0, 0), (-1, -1), 4), ("LINEBELOW", (0, 0), (-1, -1), 0.25, colors.HexColor("#dde2e9"))]))
    return t


def _contact_line(cfg):
    bits = [cfg.get("factory_address"), cfg.get("factory_phone")]
    return " | ".join(b for b in bits if b)


def receipt_pdf(p, totals: dict, cfg: dict) -> bytes:
    out = io.BytesIO()
    doc = SimpleDocTemplate(out, pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm, topMargin=18 * mm, title=p.receipt_no)
    cur = cfg.get("currency", "PKR")
    story = []
    _header(story, "PAYMENT RECEIPT", _contact_line(cfg))
    rows = [["Receipt No.", p.receipt_no], ["Date", p.paid_on.isoformat()], ["Received from", p.customer.name],
            ["Phone", p.customer.phone], ["Order", p.order.ref if p.order else "Account payment (not linked to an order)"],
            ["Amount received", f"{cur} {float(p.amount):,.2f}"], ["Payment method", p.method], ["Notes", p.notes or "-"],
            ["Received by", p.admin_username]]
    if p.voided_at:
        rows.append(["STATUS", f"VOID - {p.void_reason}"])
    story.append(_kv_table(rows))
    story.append(Spacer(1, 6 * mm))
    story.append(Paragraph("<b>Customer account position</b>", getSampleStyleSheet()["Normal"]))
    story.append(Spacer(1, 2 * mm))
    story.append(_kv_table([["Total payable", f"{cur} {totals['payable']:,.2f}"], ["Total received", f"{cur} {totals['received']:,.2f}"],
                            ["Remaining balance", f"{cur} {totals['balance']:,.2f}"]]))
    doc.build(story)
    return out.getvalue()


def invoice_pdf(o, cfg: dict) -> bytes:
    out = io.BytesIO()
    doc = SimpleDocTemplate(out, pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm, topMargin=18 * mm, title=o.ref)
    cur = cfg.get("currency", "PKR")
    paid = sum(float(x.amount) for x in o.payments if x.voided_at is None)
    story = []
    _header(story, f"ORDER INVOICE - {o.ref}", _contact_line(cfg))
    printed_at = datetime.now(PK).strftime("%d %b %Y, %I:%M %p")
    story.append(_kv_table([["Order date", o.created_at.strftime("%Y-%m-%d")], ["Printed on", printed_at], ["Status", o.status],
                            ["Customer", o.customer.name], ["Phone", o.customer.phone],
                            ["Delivery address", o.delivery_address or "-"], ["Notes", o.notes or "-"]]))
    story.append(Spacer(1, 6 * mm))
    unit = f"{cur} {float(o.unit_price):,.2f}" if o.unit_price is not None else "Price not set"
    total = f"{cur} {float(o.total_amount):,.2f}" if o.total_amount is not None else "-"
    rows = [["Product", "Size", "Qty", "Unit price", "Amount"]]
    items = list(getattr(o, "items", None) or [])
    if items:
        for it in items:
            up = float(it.unit_price) if it.unit_price is not None else None
            rows.append([it.category.title(), it.size_label, str(it.quantity),
                         f"{cur} {up:,.2f}" if up is not None else "Price not set",
                         f"{cur} {up * it.quantity:,.2f}" if up is not None else "-"])
    else:
        rows.append([o.product.category.title() if o.product else "-",
                     o.product.size_label if o.product else "-",
                     str(o.quantity), unit, total])
    t = Table(rows, colWidths=[25 * mm, 50 * mm, 15 * mm, 38 * mm, 38 * mm])
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), NAVY), ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                           ("FONTSIZE", (0, 0), (-1, -1), 9), ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#c9d0da"))]))
    story.append(t)
    story.append(Spacer(1, 5 * mm))
    tot = float(o.total_amount or 0)
    story.append(_kv_table([["Total", total], ["Received", f"{cur} {paid:,.2f}"], ["Balance due", f"{cur} {tot - paid:,.2f}"]]))
    story.append(Spacer(1, 10 * mm))
    story.append(Paragraph("Thank you for choosing HAFIZ CONCRETE.", ParagraphStyle("x", fontSize=9, textColor=STEEL)))
    doc.build(story)
    return out.getvalue()
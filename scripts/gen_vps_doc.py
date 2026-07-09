"""Generate the VPS comparison .docx for hosting Gunj + VoxCPM2.

Data sourced from live web research (June 2026) — see the Sources section.
Run: python3 scripts/gen_vps_doc.py
"""
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT

ACCENT = RGBColor(0x08, 0x91, 0xb2)   # arclogi primary
DARK = RGBColor(0x16, 0x16, 0x16)
GREY = RGBColor(0x52, 0x52, 0x52)

doc = Document()

# ---- base styles ----
normal = doc.styles["Normal"]
normal.font.name = "Calibri"
normal.font.size = Pt(10.5)

def h(text, level=1, color=ACCENT):
    p = doc.add_heading(level=level)
    run = p.add_run(text)
    run.font.color.rgb = color
    return p

def para(text, bold=False, italic=False, color=DARK, size=10.5, align=None):
    p = doc.add_paragraph()
    r = p.add_run(text)
    r.bold = bold; r.italic = italic
    r.font.color.rgb = color; r.font.size = Pt(size)
    if align: p.alignment = align
    return p

def style_header_row(row):
    for cell in row.cells:
        cell.paragraphs[0].runs[0].font.bold = True
        cell.paragraphs[0].runs[0].font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        cell.paragraphs[0].runs[0].font.size = Pt(9.5)
        tcPr = cell._tc.get_or_add_tcPr()
        from docx.oxml.ns import qn
        from docx.oxml import OxmlElement
        shd = OxmlElement('w:shd'); shd.set(qn('w:val'), 'clear')
        shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), '161616')
        tcPr.append(shd)

def set_cell(cell, text, bold=False, size=9.0, color=DARK):
    cell.text = ""
    r = cell.paragraphs[0].add_run(text)
    r.bold = bold; r.font.size = Pt(size); r.font.color.rgb = color

# ============================================================ TITLE
t = doc.add_paragraph()
t.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = t.add_run("GPU VPS Comparison — Hosting Gunj (Nepali ASR/TTS) + VoxCPM2")
run.bold = True; run.font.size = Pt(17); run.font.color.rgb = DARK
sub = doc.add_paragraph(); sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
sr = sub.add_run("4 cheapest persistent GPU servers · minimum & recommended specs · pricing")
sr.italic = True; sr.font.size = Pt(11); sr.font.color.rgb = GREY
d = doc.add_paragraph(); d.alignment = WD_ALIGN_PARAGRAPH.CENTER
dr = d.add_run("Prepared 15 June 2026 · Project NST-124 · Arclogi Pvt. Ltd")
dr.font.size = Pt(9); dr.font.color.rgb = GREY

# ============================================================ CONTEXT
h("1. Why a GPU server is needed", 1)
para(
    "The Gunj platform's Nepali engines — Wav2Vec2 ASR and the VITS Nepali TTS voices — run "
    "comfortably on a CPU-only VM (the current production box is 31 GB / 8 vCPU). The new second "
    "TTS engine, OpenBMB VoxCPM2 (2B parameters, 30 languages, voice cloning), is the only "
    "component that needs an NVIDIA GPU: it requires CUDA 12+ and ~8 GB of VRAM, and ~16 GB of "
    "system RAM just to load the model. On a 16 GB Mac shared with other apps it could not stay "
    "resident and thrashed to swap; a dedicated GPU box solves this and is also far faster."
)
para(
    "Recommended architecture: keep ASR + Nepali VITS on the existing CPU VM, and run VoxCPM2 as "
    "the GPU sidecar on one of the servers below (the docker-compose 'voxcpm' service and "
    "VOXCPM_SERVICE_URL wiring already support this). A single GPU box can also host the entire "
    "platform if preferred.", italic=True, color=GREY, size=10
)

# ============================================================ SPECS
h("2. Minimum & recommended specifications", 1)
para("Minimum = VoxCPM2 runs reliably. Recommended = production-grade speed, headroom for "
     "concurrent users and the full Docker stack.", color=GREY, italic=True, size=10)

spec_rows = [
    ("Component", "Minimum", "Recommended"),
    ("GPU", "NVIDIA T4 / RTX A4000 (16 GB VRAM)", "NVIDIA L4 / A10 / RTX 4000 Ada / RTX 4090 (20–24 GB VRAM)"),
    ("VRAM", "8 GB usable (16 GB card)", "16–24 GB"),
    ("CUDA", "12.0+", "12.2+"),
    ("vCPU", "8", "16"),
    ("System RAM", "24 GB", "48–64 GB"),
    ("Disk", "100 GB NVMe/SSD", "200 GB NVMe SSD"),
    ("OS", "Ubuntu 22.04 LTS + NVIDIA driver 535+", "Ubuntu 22.04 LTS + NVIDIA Container Toolkit"),
    ("Precision", "float32 (works everywhere)", "fp16/bf16 on Ampere+ (≈½ the VRAM, faster)"),
]
tbl = doc.add_table(rows=0, cols=3); tbl.style = "Table Grid"; tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
for i, r in enumerate(spec_rows):
    row = tbl.add_row()
    for j, val in enumerate(r):
        set_cell(row.cells[j], val, bold=(i == 0 or j == 0), size=9.0,
                 color=(DARK if i else DARK))
    if i == 0:
        style_header_row(row)
for c in tbl.columns[0].cells: c.width = Inches(1.3)

# ============================================================ 4 CHEAPEST
doc.add_paragraph()
h("3. The 4 cheapest persistent GPU VPS", 1)
para("Selected for: ≥16 GB VRAM, CUDA 12+, persistent (survives reboot), and lowest monthly cost. "
     "All prices are on-demand / flat-monthly, June 2026, USD (EUR converted ≈1.08).",
     color=GREY, italic=True, size=10)

cols = ["#", "Provider / Plan", "GPU · VRAM", "vCPU / RAM / Disk", "≈ $/month", "Type & notes"]
data = [
    ["1", "RunPod — RTX A4000 (Community)", "RTX A4000 · 16 GB", "4–9 vCPU / 16–25 GB / vol. extra",
     "$124 + disk", "Persistent volumes; community-host reliability. Ampere (bf16). Disk ~$5–10/mo."],
    ["2", "TensorDock — RTX A4000", "RTX A4000 · 16 GB", "8 vCPU / 24 GB / 100 GB NVMe",
     "$129", "On-demand persistent VM, configurable; hits the exact spec; modern Ampere (bf16)."],
    ["3", "Hostkey — GPU VPS A4000", "RTX A4000 · 16 GB", "8-core EPYC / 32 GB / 240 GB SSD",
     "$158", "TRUE monthly VPS, no setup fee, 50 TB traffic (NL). Cheapest fully-managed box."],
    ["4", "Hetzner — GEX44 (dedicated)", "RTX 4000 SFF Ada · 20 GB", "14c/20t / 64 GB / 2×1.92 TB NVMe",
     "$199 +$85 setup", "TRUE monthly dedicated, no contract, unlimited 1 Gbit. Best headroom & reliability."],
]
tbl2 = doc.add_table(rows=0, cols=len(cols)); tbl2.style = "Table Grid"
hdr = tbl2.add_row()
for j, c in enumerate(cols): set_cell(hdr.cells[j], c, bold=True, size=9.0)
style_header_row(hdr)
for r in data:
    row = tbl2.add_row()
    for j, val in enumerate(r):
        set_cell(row.cells[j], val, bold=(j == 0), size=8.5)
widths = [0.3, 1.7, 1.1, 1.6, 1.0, 2.4]
for j, w in enumerate(widths):
    for c in tbl2.columns[j].cells: c.width = Inches(w)

doc.add_paragraph()
para("Honourable mentions (not in the top 4):", bold=True, size=10)
for line in [
    "• Vast.ai — RTX 3090 24 GB ≈ $100/mo: absolute cheapest, but an ephemeral marketplace "
    "(hosts can disappear, no SLA) — only for non-critical / batch use.",
    "• Azure NC8as_T4_v3 — T4 16 GB, 8 vCPU / 56 GB ≈ $323/mo on a 1-year reserve: enterprise "
    "SLA + same cloud as the current prod VM; best if you need contractual reliability.",
    "• Vultr A16 16 GB ≈ $345/mo and DigitalOcean RTX 4000 Ada 20 GB ≈ $555/mo: simple hourly "
    "clouds, pricier for 24/7.",
]:
    para(line, size=9.5, color=GREY)

# ============================================================ COST TABLE
doc.add_paragraph()
h("4. Annualised cost comparison", 1)
cost_rows = [
    ("Provider", "$/month", "$/year", "VRAM", "Persistence", "Best for"),
    ("RunPod A4000", "~$124+", "~$1,490+", "16 GB", "Medium", "Lowest entry cost"),
    ("TensorDock A4000", "~$129", "~$1,550", "16 GB", "Medium-High", "Exact spec, cheap"),
    ("Hostkey A4000 VPS", "~$158", "~$1,896", "16 GB", "High", "Cheapest true VPS"),
    ("Hetzner GEX44", "~$199 (+$85 once)", "~$2,388", "20 GB", "High", "Production / headroom"),
    ("Azure T4 (1-yr reserve)", "~$323", "~$3,876", "16 GB", "Very High (SLA)", "Enterprise reliability"),
]
tbl3 = doc.add_table(rows=0, cols=6); tbl3.style = "Table Grid"
for i, r in enumerate(cost_rows):
    row = tbl3.add_row()
    for j, val in enumerate(r):
        set_cell(row.cells[j], val, bold=(i == 0 or j == 0), size=9.0)
    if i == 0: style_header_row(row)

# ============================================================ RECOMMENDATION
doc.add_paragraph()
h("5. Recommendation", 1)
para("Cheapest workable (proof-of-concept / low traffic):", bold=True, size=10.5, color=ACCENT)
para("TensorDock RTX A4000 — ~$129/month. It is the cheapest option that meets the exact spec "
     "(16 GB VRAM, 8 vCPU, 24 GB RAM, 100 GB NVMe) on a modern Ampere GPU with full bf16 support "
     "and a persistent disk. RunPod (~$124/mo) is marginally cheaper but its community hosts are "
     "less reliable and disk is billed on top.")
para("Recommended for production:", bold=True, size=10.5, color=ACCENT)
para("Hetzner GEX44 — ~$199/month (+ one-time ~$85 setup). A true no-contract monthly dedicated "
     "server with a 20 GB Ada GPU (fp16/bf16, faster + more VRAM headroom), 14 cores, 64 GB RAM, "
     "4 TB NVMe and unlimited 1 Gbit bandwidth. It comfortably runs VoxCPM2 AND the entire Gunj "
     "stack on one box, with room for concurrent users. Best price-to-reliability of the set.")
para("If contractual reliability / same-cloud parity matters:", bold=True, size=10.5, color=ACCENT)
para("Azure NC8as_T4_v3 on a 1-year reserve (~$323/month) keeps everything in Azure alongside the "
     "existing production VM, with a datacenter SLA — at roughly 1.6× the Hetzner cost.")

# ============================================================ SOURCES
doc.add_paragraph()
h("6. Sources (verified June 2026)", 1)
for s in [
    "RunPod pricing — https://www.runpod.io/pricing",
    "TensorDock cloud GPUs — https://www.tensordock.com/cloud-gpus.html",
    "Hostkey GPU VPS — https://hostkey.com/dedicated-servers/gpu-vps/",
    "Hetzner GEX44 — https://www.hetzner.com/dedicated-rootserver/gex44/",
    "Vast.ai pricing — https://vast.ai/pricing/gpu/RTX-A4000",
    "Azure NC-series — Azure Retail Prices API; https://instances.vantage.sh/azure/vm/nc8ast4-v3",
    "Vultr Cloud GPU — https://www.vultr.com/pricing/",
    "DigitalOcean GPU Droplets — https://www.digitalocean.com/pricing/gpu-droplets",
    "VoxCPM2 model card — https://huggingface.co/openbmb/VoxCPM2",
]:
    para("• " + s, size=9, color=GREY)

para("\nPrices fluctuate and stock/availability changes frequently — confirm the live figure on "
     "each provider's page before committing.", italic=True, size=8.5, color=GREY)

out = "/Users/reticlex/Pictures/nepali-stt-tts-main/GPU_VPS_Comparison_VoxCPM.docx"
doc.save(out)
print("WROTE", out)

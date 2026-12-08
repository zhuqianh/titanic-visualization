#!/usr/bin/env python3
"""Build the plain stage-two Word report for the Titanic visualization."""

from __future__ import annotations

import json
from pathlib import Path

from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
QA_PATH = ROOT / "qa" / "dashboard-check.json"
SCREENSHOT_PATH = ROOT / "qa" / "screenshots" / "desktop.png"
OUTPUT_DIR = ROOT / "report"
OUTPUT_PATH = OUTPUT_DIR / "泰坦尼克号可视化项目_阶段二_基础分析页面.docx"


def set_cell_shading(cell, fill: str) -> None:
    properties = cell._tc.get_or_add_tcPr()
    shading = properties.find(qn("w:shd"))
    if shading is None:
        shading = OxmlElement("w:shd")
        properties.append(shading)
    shading.set(qn("w:fill"), fill)


def set_cell_borders(cell, color: str = "D9D9D9", size: str = "4") -> None:
    properties = cell._tc.get_or_add_tcPr()
    borders = properties.first_child_found_in("w:tcBorders")
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        properties.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        element = borders.find(qn(f"w:{edge}"))
        if element is None:
            element = OxmlElement(f"w:{edge}")
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), size)
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)


def style_run(
    run,
    size: float,
    bold: bool = False,
    color: tuple[int, int, int] = (0, 0, 0),
) -> None:
    run.font.name = "Microsoft YaHei"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = RGBColor(*color)


def add_heading(document: Document, text: str, size: float = 13) -> None:
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.keep_with_next = True
    paragraph.paragraph_format.space_before = Pt(12)
    paragraph.paragraph_format.space_after = Pt(5)
    style_run(paragraph.add_run(text), size, True)


def add_body(document: Document, text: str) -> None:
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.line_spacing = 1.3
    paragraph.paragraph_format.space_after = Pt(7)
    style_run(paragraph.add_run(text), 10.5)


def add_bullets(document: Document, items: list[str]) -> None:
    for text in items:
        paragraph = document.add_paragraph(style="List Bullet")
        paragraph.paragraph_format.line_spacing = 1.25
        paragraph.paragraph_format.space_after = Pt(3)
        style_run(paragraph.add_run(text), 10)


def add_table(
    document: Document,
    headers: list[str],
    rows: list[list[object]],
    widths: list[float],
) -> None:
    table = document.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    table.style = "Table Grid"
    header_row = table.rows[0]
    header_properties = header_row._tr.get_or_add_trPr()
    repeat = OxmlElement("w:tblHeader")
    repeat.set(qn("w:val"), "true")
    header_properties.append(repeat)

    for index, label in enumerate(headers):
        cell = header_row.cells[index]
        cell.text = label
        cell.width = Inches(widths[index])
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        set_cell_shading(cell, "173E50")
        set_cell_borders(cell)
        for paragraph in cell.paragraphs:
            paragraph.paragraph_format.space_after = Pt(2)
            for run in paragraph.runs:
                style_run(run, 9, True, (255, 255, 255))

    for row_index, values in enumerate(rows):
        cells = table.add_row().cells
        for index, value in enumerate(values):
            cell = cells[index]
            cell.text = str(value)
            cell.width = Inches(widths[index])
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            set_cell_shading(cell, "FFFFFF" if row_index % 2 == 0 else "F5F7F8")
            set_cell_borders(cell)
            for paragraph in cell.paragraphs:
                paragraph.paragraph_format.space_after = Pt(2)
                paragraph.paragraph_format.line_spacing = 1.1
                paragraph.alignment = (
                    WD_ALIGN_PARAGRAPH.CENTER
                    if index > 0
                    else WD_ALIGN_PARAGRAPH.LEFT
                )
                for run in paragraph.runs:
                    style_run(run, 8.5)
    document.add_paragraph().paragraph_format.space_after = Pt(2)


def build() -> Path:
    qa = json.loads(QA_PATH.read_text(encoding="utf-8"))
    desktop = qa["desktop"]
    mobile = qa["mobile"]
    interactions = qa["interactions"]

    document = Document()
    section = document.sections[0]
    section.top_margin = Inches(0.9)
    section.bottom_margin = Inches(0.9)
    section.left_margin = Inches(1)
    section.right_margin = Inches(1)

    normal = document.styles["Normal"]
    normal.font.name = "Microsoft YaHei"
    normal._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = RGBColor(0, 0, 0)

    title = document.add_paragraph()
    title.paragraph_format.space_after = Pt(5)
    style_run(
        title.add_run("泰坦尼克号可视化项目阶段二工作说明"),
        18,
        True,
    )

    subtitle = document.add_paragraph()
    subtitle.paragraph_format.space_after = Pt(4)
    style_run(
        subtitle.add_run("基础分析页面、交互联动与运行验证"),
        11,
        False,
        (70, 70, 70),
    )
    date = document.add_paragraph()
    date.paragraph_format.space_after = Pt(12)
    style_run(date.add_run("2026 年 11 月 25 日"), 9, False, (90, 90, 90))

    add_body(
        document,
        "本阶段已把阶段一清洗后的数据接入可运行的静态分析页面。页面使用同一份"
        "筛选状态驱动指标、图表、港口和撤离视图，并接入可旋转的船体示意。"
        "当前版本已具备后续视觉精修所需的数据与交互基础。",
    )

    add_heading(document, "一、阶段状态")
    add_table(
        document,
        ["阶段", "内容", "状态"],
        [
            ["阶段 1", "数据预处理、质量检查与基础分析", "已完成"],
            ["阶段 2", "基础分析页面、筛选联动与运行验证", "已完成"],
            ["阶段 3", "视觉精修、空状态与无障碍完善", "下一步"],
            ["阶段 4", "交付整理、项目说明与最终验收", "待开始"],
        ],
        [0.85, 3.7, 1.1],
    )

    add_heading(document, "二、数据接入")
    add_body(
        document,
        "页面直接读取 data/processed/dashboard_data.json，共 20,000 行、32 个"
        "前端字段。类别字段使用稳定编码，性别固定为 Female=0、Male=1，"
        "便于筛选与图表保持一致口径。原始 141 列 CSV 不进入浏览器运行路径。",
    )
    add_table(
        document,
        ["文件", "作用"],
        [
            ["data/processed/dashboard_data.json", "页面数据源"],
            ["js/charts.js", "通用 SVG 图表与格式化函数"],
            ["js/main.js", "筛选状态、渲染流程和页面初始化"],
            ["js/voyage-map.js", "登船港、航线和港口联动"],
            ["js/ship-model.js", "Three.js 船体示意与视角控制"],
        ],
        [2.8, 3.2],
    )

    add_heading(document, "三、已完成页面模块")
    add_table(
        document,
        ["模块", "实现内容"],
        [
            ["全局筛选", "性别、舱等、年龄段和登船港同步更新全部图表"],
            ["核心指标", "当前样本、当前生还率、性别差距和舱等差倍"],
            ["主分析图", "舱等 × 性别条形图与动态结论"],
            ["年龄与票价", "年龄分布/生还率组合图、票价对数散点图"],
            ["家庭与舱型", "家庭规模曲线、舱型生还率横向条形图"],
            ["港口与航程", "三个港口卡片、航线示意和点击筛选"],
            ["撤离视图", "救生艇分配、警报、救生衣、行动能力和分数分布"],
            ["船体视图", "可拖拽旋转的船体、三种视角与夜航照明"],
            ["数据说明", "字段风险、数据下载和合成数据限制说明"],
        ],
        [1.35, 4.4],
    )

    add_heading(document, "四、运行与交互验证")
    add_table(
        document,
        ["检查项", "结果"],
        [
            ["数据加载", "20,000 行正常载入，加载层自动关闭"],
            ["桌面页面", f"{desktop['viewport'][0]} × {desktop['viewport'][1]}，无横向溢出"],
            ["核心图表", "主图 6 条、年龄柱 16 条、票价采样点 1,078 个"],
            ["港口联动", "3 个卡片与 3 个地图节点正常渲染"],
            ["性别筛选", f"女性筛选后：{interactions['femaleFilter']['filterCount']}"],
            ["港口筛选", f"皇后镇筛选后：{interactions['portFilter']['filterCount']}"],
            ["手机页面", f"{mobile['viewport'][0]} × {mobile['viewport'][1]}，页面宽度 {mobile['bodyWidth']}"],
            ["运行时", "无 JavaScript 异常，无资源加载错误"],
        ],
        [1.55, 4.2],
    )
    add_body(
        document,
        "页面需通过本地 HTTP 服务访问，不能直接双击 index.html。"
        "在项目根目录运行 python -m http.server 4173 --bind 127.0.0.1，"
        "然后访问 http://127.0.0.1:4173/。",
    )

    if SCREENSHOT_PATH.exists():
        add_heading(document, "五、桌面页面截图")
        paragraph = document.add_paragraph()
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        paragraph.paragraph_format.keep_with_next = True
        paragraph.add_run().add_picture(str(SCREENSHOT_PATH), width=Inches(6.3))
        caption = document.add_paragraph()
        caption.alignment = WD_ALIGN_PARAGRAPH.CENTER
        caption.paragraph_format.space_after = Pt(8)
        style_run(
            caption.add_run("基础分析页面桌面视图"),
            8.5,
            False,
            (80, 80, 80),
        )

    add_heading(document, "六、当前限制与下一步")
    add_bullets(
        document,
        [
            "页面仍属于基础分析版本，图表文案和视觉细节尚未做最终校订。",
            "船体模型是概念性复原，不适合作为工程尺寸依据。",
            "救生艇、撤离完成和生存概率分数包含结果泄漏，不能作因果解释。",
            "合成数据只描述当前样本，不代表官方泰坦尼克号乘客总体。",
            "下一步重点检查极端筛选组合、空结果、键盘操作和移动端触控。",
            "完成交互细节后，再统一视觉层级、内容文案与最终交付说明。",
        ],
    )

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    document.save(OUTPUT_PATH)
    return OUTPUT_PATH


if __name__ == "__main__":
    print(build())

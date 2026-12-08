#!/usr/bin/env python3
"""Build the plain stage-one Word report for the Titanic visualization."""

from __future__ import annotations

import csv
import json
from pathlib import Path

from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
FINDINGS_PATH = ROOT / "analysis" / "analysis_findings.json"
QUALITY_PATH = ROOT / "analysis" / "data_quality_checks.json"
ASSETS_PATH = ROOT / "assets" / "asset_catalog.csv"
IMAGE_PATH = ROOT / "assets" / "images" / "titanic-1912-web.jpg"
OUTPUT_DIR = ROOT / "report"
OUTPUT_PATH = OUTPUT_DIR / "泰坦尼克号可视化项目_阶段一_数据预处理与素材准备.docx"


def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shading = tc_pr.find(qn("w:shd"))
    if shading is None:
        shading = OxmlElement("w:shd")
        tc_pr.append(shading)
    shading.set(qn("w:fill"), fill)


def set_cell_borders(cell, color: str = "D9D9D9", size: str = "4") -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    borders = tc_pr.first_child_found_in("w:tcBorders")
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        tc_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = f"w:{edge}"
        element = borders.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), size)
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)


def set_repeat_table_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    repeat = OxmlElement("w:tblHeader")
    repeat.set(qn("w:val"), "true")
    tr_pr.append(repeat)


def add_table(
    document: Document,
    headers: list[str],
    rows: list[list[object]],
    widths: list[float] | None = None,
) -> None:
    table = document.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    table.style = "Table Grid"
    header = table.rows[0]
    set_repeat_table_header(header)
    for index, label in enumerate(headers):
        cell = header.cells[index]
        cell.text = str(label)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        set_cell_shading(cell, "173E50")
        set_cell_borders(cell)
        for paragraph in cell.paragraphs:
            paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
            paragraph.paragraph_format.space_after = Pt(2)
            for run in paragraph.runs:
                run.font.name = "Microsoft YaHei"
                run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
                run.font.size = Pt(9)
                run.font.bold = True
                run.font.color.rgb = RGBColor(255, 255, 255)

    for row_index, values in enumerate(rows):
        cells = table.add_row().cells
        fill = "FFFFFF" if row_index % 2 == 0 else "F5F7F8"
        for index, value in enumerate(values):
            cell = cells[index]
            cell.text = "" if value is None else str(value)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            set_cell_shading(cell, fill)
            set_cell_borders(cell)
            for paragraph in cell.paragraphs:
                paragraph.paragraph_format.space_after = Pt(2)
                paragraph.paragraph_format.line_spacing = 1.1
                paragraph.alignment = (
                    WD_ALIGN_PARAGRAPH.CENTER if index > 0 else WD_ALIGN_PARAGRAPH.LEFT
                )
                for run in paragraph.runs:
                    run.font.name = "Microsoft YaHei"
                    run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
                    run.font.size = Pt(8.5)
                    run.font.color.rgb = RGBColor(0, 0, 0)

    if widths:
        for row in table.rows:
            for index, width in enumerate(widths):
                row.cells[index].width = Inches(width)

    document.add_paragraph().paragraph_format.space_after = Pt(2)


def add_body(document: Document, text: str, bold_prefix: str | None = None) -> None:
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.line_spacing = 1.3
    paragraph.paragraph_format.space_after = Pt(7)
    if bold_prefix and text.startswith(bold_prefix):
        prefix = paragraph.add_run(bold_prefix)
        prefix.bold = True
        paragraph.add_run(text[len(bold_prefix) :])
    else:
        paragraph.add_run(text)
    for run in paragraph.runs:
        run.font.name = "Microsoft YaHei"
        run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
        run.font.size = Pt(10.5)
        run.font.color.rgb = RGBColor(0, 0, 0)


def add_numbered(document: Document, items: list[str]) -> None:
    for item in items:
        paragraph = document.add_paragraph(style="List Number")
        paragraph.paragraph_format.line_spacing = 1.25
        paragraph.paragraph_format.space_after = Pt(3)
        run = paragraph.add_run(item)
        run.font.name = "Microsoft YaHei"
        run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
        run.font.size = Pt(10)
        run.font.color.rgb = RGBColor(0, 0, 0)


def add_bullets(document: Document, items: list[str]) -> None:
    for item in items:
        paragraph = document.add_paragraph(style="List Bullet")
        paragraph.paragraph_format.line_spacing = 1.25
        paragraph.paragraph_format.space_after = Pt(3)
        run = paragraph.add_run(item)
        run.font.name = "Microsoft YaHei"
        run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
        run.font.size = Pt(10)
        run.font.color.rgb = RGBColor(0, 0, 0)


def add_heading(document: Document, text: str, level: int = 1) -> None:
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.keep_with_next = True
    paragraph.paragraph_format.space_before = Pt(12 if level == 1 else 8)
    paragraph.paragraph_format.space_after = Pt(5)
    run = paragraph.add_run(text)
    run.font.name = "Microsoft YaHei"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
    run.font.size = Pt(13 if level == 1 else 11)
    run.font.bold = True
    run.font.color.rgb = RGBColor(0, 0, 0)


def build_report() -> Path:
    findings = json.loads(FINDINGS_PATH.read_text(encoding="utf-8"))
    quality = json.loads(QUALITY_PATH.read_text(encoding="utf-8"))

    with ASSETS_PATH.open("r", encoding="utf-8-sig", newline="") as handle:
        assets = list(csv.DictReader(handle))

    group = findings["group_summaries"]
    sex_map = {item["value"]: item for item in group["Sex"]}
    class_map = {str(item["value"]): item for item in group["Pclass"]}
    port_map = {str(item["value"]): item for item in group["Embarked"]}
    cabin_map = {str(item["value"]): item for item in group["CabinType"]}
    lifeboat_map = {str(item["value"]): item for item in group["LifeboatAssigned"]}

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
    title_run = title.add_run("泰坦尼克号可视化项目阶段一工作说明")
    title_run.font.name = "Microsoft YaHei"
    title_run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
    title_run.font.size = Pt(18)
    title_run.font.bold = True
    title_run.font.color.rgb = RGBColor(0, 0, 0)

    subtitle = document.add_paragraph()
    subtitle.paragraph_format.space_after = Pt(4)
    subtitle_run = subtitle.add_run("数据预处理、基础分析与图片素材准备")
    subtitle_run.font.name = "Microsoft YaHei"
    subtitle_run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
    subtitle_run.font.size = Pt(11)
    subtitle_run.font.color.rgb = RGBColor(70, 70, 70)

    date = document.add_paragraph()
    date.paragraph_format.space_after = Pt(12)
    date_run = date.add_run("2026 年 11 月 25 日")
    date_run.font.name = "Microsoft YaHei"
    date_run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
    date_run.font.size = Pt(9)
    date_run.font.color.rgb = RGBColor(90, 90, 90)

    add_body(
        document,
        "本阶段的目标是先建立可靠的数据口径和素材基础，再进入页面交互开发。"
        "当前已完成原始 CSV 的清洗、字段角色划分、基础分组统计、前端精简数据生成，"
        "并筛选了可用的公共领域历史图片。下一阶段可以直接使用统一数据源制作分析页面，"
        "不需要重复处理原始 141 列数据。",
    )

    add_heading(document, "一、阶段划分与当前状态")
    add_table(
        document,
        ["阶段", "工作内容", "当前状态"],
        [
            ["阶段 1", "原始数据清洗、字段规范、质量检查", "已完成"],
            ["阶段 2", "基础分析与可视化映射", "已完成"],
            ["阶段 3", "历史图片素材检索、授权核对与目录整理", "已完成"],
            ["阶段 4", "分析页面、筛选联动、航程与船体视图", "下一步"],
        ],
        [0.85, 3.8, 1.1],
    )

    add_heading(document, "二、数据预处理结果")
    add_body(
        document,
        f"原始数据共 {quality['row_count']:,} 行、{quality['raw_column_count']} 列。"
        f"清洗后保留 {quality['clean_column_count']} 个分析字段，"
        f"其中生还者 {quality['survived_count']:,} 人，总体生还率 "
        f"{quality['overall_survival_rate_pct']:.2f}%。PassengerId 无重复，"
        "Survived 与 Pclass 没有非法取值。",
    )
    add_numbered(
        document,
        [
            "统一空值口径并去除字段两端空格。",
            "规范 Sex、Embarked 等类别名称，布尔字段转为 0/1。",
            "派生 AgeBand 与 FareBand，分别用于年龄段和票价段分析。",
            "将救生艇、撤离完成、救援时间和生存概率分数标记为结果泄漏字段。",
            "生成选择字段 CSV、前端精简 JSON、字段角色表、质量检查与分组统计。",
        ],
    )

    add_heading(document, "三、产出文件", level=2)
    add_table(
        document,
        ["项目内路径", "内容", "用途"],
        [
            [
                "analysis/preprocess_titanic.py",
                "可重复执行的清洗脚本",
                "后续更新数据时重新生成全部结果",
            ],
            [
                "data/processed/titanic_clean_selected.csv",
                "34 个字段的清洗后明细",
                "人工核对、二次分析与导出",
            ],
            [
                "data/processed/dashboard_data.json",
                "类别编码后的 20,000 行精简数据",
                "网页直接读取，减少加载体积",
            ],
            [
                "analysis/analysis_summary.csv",
                "按关键字段展开的分组统计",
                "图表数值与结论核对",
            ],
            [
                "analysis/field_catalog.csv",
                "字段角色、用途与风险",
                "防止把结果字段误作解释变量",
            ],
            [
                "analysis/data_quality_checks.json",
                "缺失、重复与非法值检查",
                "数据质量说明与复现检查",
            ],
        ],
        [2.25, 2.0, 1.55],
    )

    add_heading(document, "四、数据质量与口径")
    raw_missing = quality["raw_missing_by_field"]
    missing_rows = [
        ["年龄 Age", raw_missing.get("Age", 0), "单独设为 Unknown"],
        ["舱型 CabinType", raw_missing.get("CabinType", 0), "保留 Unknown，不参与默认排行"],
        ["到救生艇距离", raw_missing.get("DistanceToLifeboat", 0), "空值不当作 0"],
        ["救援时间", raw_missing.get("RescueTime", 0), "仅生还者存在，属于结果字段"],
        ["国籍 Nationality", raw_missing.get("Nationality", 0), "保留 Unknown"],
        ["来源国 CountryOfOrigin", raw_missing.get("CountryOfOrigin", 0), "保留 Unknown"],
        ["旅行目的 TravelPurpose", raw_missing.get("TravelPurpose", 0), "保留 Unknown"],
    ]
    add_table(
        document,
        ["字段", "缺失数", "处理方式"],
        missing_rows,
        [1.8, 0.8, 3.15],
    )
    add_bullets(
        document,
        [
            "年龄以 13、20、60 岁为界分为儿童、少年、成人和长者。",
            "票价分布明显右偏，散点与区间图应使用对数刻度。",
            "生还率比较必须依赖当前筛选样本的数量，避免小样本百分比造成误读。",
        ],
    )

    add_heading(document, "五、基础分析结论")
    add_table(
        document,
        ["分组", "样本数", "生还率", "观察"],
        [
            [
                "女性",
                f"{sex_map['Female']['count']:,}",
                f"{sex_map['Female']['survival_rate_pct']:.2f}%",
                "一阶差异最明显",
            ],
            [
                "男性",
                f"{sex_map['Male']['count']:,}",
                f"{sex_map['Male']['survival_rate_pct']:.2f}%",
                "低于总体 11.57 个百分点",
            ],
            [
                "头等舱",
                f"{class_map['1']['count']:,}",
                f"{class_map['1']['survival_rate_pct']:.2f}%",
                "约为三等舱的 7.49 倍",
            ],
            [
                "二等舱",
                f"{class_map['2']['count']:,}",
                f"{class_map['2']['survival_rate_pct']:.2f}%",
                "接近总体水平",
            ],
            [
                "三等舱",
                f"{class_map['3']['count']:,}",
                f"{class_map['3']['survival_rate_pct']:.2f}%",
                "样本最多且生还率最低",
            ],
            [
                "套房",
                f"{cabin_map['Suite']['count']:,}",
                f"{cabin_map['Suite']['survival_rate_pct']:.2f}%",
                "舱型差异显著",
            ],
            [
                "合住舱",
                f"{cabin_map['Shared']['count']:,}",
                f"{cabin_map['Shared']['survival_rate_pct']:.2f}%",
                "空间与资源约束最明显",
            ],
        ],
        [1.1, 1.0, 1.0, 2.65],
    )
    add_body(
        document,
        "舱等与性别是最稳定的主分界。头等舱女性生还率为 94.25%，"
        "三等舱男性仅为 1.29%。三个登船港口的生还率介于 25.90% 至 28.10%，"
        "差异只有 2.19 个百分点，因此港口适合承担地理叙事，不适合单独解释生还差异。",
    )
    add_body(
        document,
        "救生艇字段需要特别说明。获得艇位组生还率为 100%，未获得艇位组为 1.99%；"
        "撤离完成也与生还标签完全对应。它们适合用于撤离流程或模型结果视图，"
        "不能作为因果因素。",
    )

    add_heading(document, "六、图片素材准备")
    add_body(
        document,
        "素材优先选用 1911 至 1912 年发表的历史照片、宣传图和档案照片。"
        "当前已将一张泰坦尼克号历史照片保存到项目内，并整理了 6 条候选素材的"
        "来源、授权与建议用途。",
    )
    asset_rows = []
    for item in assets:
        asset_rows.append(
            [
                item["title"],
                item["planned_use"],
                item["license"],
                "已保存" if item["status"] == "Downloaded" else "已登记来源",
            ]
        )
    add_table(
        document,
        ["素材", "建议用途", "授权", "状态"],
        asset_rows,
        [1.8, 1.9, 1.25, 0.8],
    )
    if IMAGE_PATH.exists():
        picture = document.add_paragraph()
        picture.alignment = WD_ALIGN_PARAGRAPH.CENTER
        picture.paragraph_format.keep_with_next = True
        picture.add_run().add_picture(str(IMAGE_PATH), width=Inches(5.4))
        caption = document.add_paragraph()
        caption.alignment = WD_ALIGN_PARAGRAPH.CENTER
        caption.paragraph_format.space_after = Pt(8)
        caption_run = caption.add_run(
            "RMS Titanic 4，1912。Wikimedia Commons，Public domain。"
        )
        caption_run.font.name = "Microsoft YaHei"
        caption_run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
        caption_run.font.size = Pt(8.5)
        caption_run.font.color.rgb = RGBColor(80, 80, 80)

    add_heading(document, "七、后续可视化模块")
    add_table(
        document,
        ["模块", "主要字段", "呈现方式", "结论重点"],
        [
            [
                "生还结构",
                "Survived, Pclass, Sex",
                "分组条形图或热力图",
                "阶层与性别的双重分界",
            ],
            [
                "年龄与票价",
                "Age, AgeBand, Fare, FareBand",
                "分布图、散点图",
                "人群构成与资源差异",
            ],
            [
                "航程",
                "Embarked, OriginCity",
                "北大西洋航线图",
                "登船结构与地理叙事",
            ],
            [
                "船体空间",
                "ShipDeck, ShipSection, CabinType",
                "船体剖面与甲板小多图",
                "空间位置与舱型差异",
            ],
            [
                "撤离流程",
                "LifeboatAssigned, EvacuationCompleted",
                "阶段流程或漏斗图",
                "展示结果关联并提示泄漏",
            ],
        ],
        [1.25, 1.95, 1.35, 1.25],
    )

    add_heading(document, "八、限制与下一步")
    add_body(
        document,
        "本数据为 20,000 行合成数据，不等同于官方泰坦尼克号乘客名册。"
        "合成字段可能保留了生成规则，因此所有结论只描述当前数据。"
        "页面中的计数、生还率与筛选结果必须统一从 dashboard_data.json 计算。",
    )
    add_body(
        document,
        "下一步将基于当前数据接口完成分析页面基础框架：全局筛选、"
        "舱等与性别主图、年龄与票价辅助图、登船港联动和船体空间视图。"
        "完成基础图表后，再评估是否有必要加入更重的 3D 模型与动画，"
        "避免视觉效果先于数据表达。",
    )

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    document.save(OUTPUT_PATH)
    return OUTPUT_PATH


if __name__ == "__main__":
    print(build_report())

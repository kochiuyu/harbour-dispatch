"""Build independently linkable classroom pages around the shared Harbour Dispatch map."""
import json
from hashlib import sha256
from shutil import copyfile
from html import escape
from pathlib import Path
import argparse
import zipfile
import shutil
import subprocess
import sys
import tempfile

DIST = Path(__file__).resolve().parent / "dist"
PAGES = DIST / "simulations"
LANGS = ("en", "zh-HK", "zh-CN")
DIRECTORY = ("Teaching simulations", "教學模擬", "教学模拟")
LANGUAGE = ("Language", "語言", "语言")
PREVIEW = ("Map preview", "地圖預覽", "地图预览")
PLAYABLE = ("Playable simulation", "可遊玩的模擬", "可游玩的模拟")
MAP_LINK = ("Open full map", "開啟完整地圖", "打开完整地图")
CLASS_SCRIPTS = ("service.js", "copy.js", "regions.js", "year-model.js", "year-copy.js",
                 "days-model.js", "days-copy.js", "missions.js", "mission-copy.js",
                 "class-model.js", "class-copy.js", "classroom.js")
LESSON_SCRIPTS = {
    "harbour-air-taxi": ("shift.js", "exercise.js"),
    "harbour-light-show": ("economics.js", "festival.js", "performance.js"),
    "the-peak-show": ("economics.js", "long-show.js", "show.js"),
    "mountain-rescue": (*CLASS_SCRIPTS, "exercise.js"),
}
YEAR_SCRIPTS = (*CLASS_SCRIPTS, "year.js")
DAYS_SCRIPTS = ("mission-view.js", "days.js")
DAYS_TITLE = ("Three days on duty", "搜救值勤三天", "搜救值班三天")
DAYS_LINK = ("Missions · Three days", "任務 · 三天挑戰", "任务 · 三天挑战")
YEAR_TITLE = ("Annual rescue budget", "年度搜救預算", "年度搜救预算")
YEAR_LINK = ("Annual budget · 8 regions", "年度預算 · 八個地區", "年度预算 · 八个地区")
SHIFT_LINK = ("Lion Rock · single shift", "獅子山 · 單一更次", "狮子山 · 单班练习")
VIEWS = {
    "show": ("Spectator views and ferries", "觀眾視角與渡輪", "观众视角与渡轮"),
    "flight": ("Pier and rooftop approaches", "碼頭與天台進場", "码头与天台进场"),
    "parcel": ("Waterfront sites", "海濱選址", "海滨选址"),
    "route": ("Water and land routes", "水面與陸地航線", "水面与陆地航线"),
    "trail": ("Ridge and trail profiles", "山脊視線與山徑剖面", "山脊视线与山径剖面"),
}
# Each entry owns its page, learning question and initial map view.
LESSONS = [
    ("harbour-air-taxi", ("Airport air taxi market", "機場空中的士市場", "机场空中出租车市场"),
     ("Choose a fare before bookings close. Your goal is to earn the most profit on the morning flight.",
      "訂位截止前選定票價。你的目標是讓早班航機賺取最高利潤。",
      "订座截止前选定票价。你的目标是让早班航班赚取最高利润。"), [("flight",0),("parcel",2)]),
    ("harbour-light-show", ("Victoria Harbour drone light show", "維港無人機燈光表演", "维港无人机灯光表演"),
     ("Use the simulated forecast to decide before tonight’s weather is revealed.",
      "根據模擬預報，在今晚的天氣揭曉前決定怎樣安排演出。",
      "根据模拟预报，在今晚的天气揭晓前决定怎样安排演出。"), [("show",1)]),
    ("the-peak-show", ("Repulse Bay drone show", "淺水灣無人機表演", "浅水湾无人机表演"),
     ("Choose a programme and a fleet, then watch the show. Repulse Bay beach is an illustrative classroom site, not a real drone-show venue.",
      "選擇節目和機隊，然後觀看演出。淺水灣沙灘是課堂示意場地，並非真實的無人機表演場地。",
      "选择节目和机队，然后观看演出。浅水湾沙滩是课堂示意场地，并非真实的无人机表演场地。"), [("show",0)]),
    ("shared-corridors", ("Shared low-altitude corridors", "共享低空走廊", "共享低空走廊"),
     ("Two operators want the same stretch of harbour airspace. Compare alternative routes, then inspect when a ferry crosses the proposed show area. Which use would you move?",
      "兩個營運者想使用維港同一段空域。比較備選航線，再查看渡輪何時駛經假設的表演範圍。你會調整哪項安排？",
      "两个运营方想使用维港同一段空域。比较备选航线，再查看渡轮何时驶经假设的表演范围。你会调整哪项安排？"), [("route",0),("show",0)]),
    ("waterfront-siting", ("Waterfront siting studio", "海濱選址工作坊", "海滨选址工作坊"),
     ("Which waterfront site offers the best trade-off between open space and passenger access? Compare four parcels using roof coverage, nearby building heights and the distance to an MTR exit.",
      "哪個海濱場地最能兼顧空間與乘客接駁？比較四個片區的屋頂覆蓋、鄰近樓宇高度和港鐵出口距離。",
      "哪个海滨场地最能兼顾空间与乘客接驳？比较四个片区的屋顶覆盖、邻近楼宇高度和港铁出口距离。"), [("parcel",0)]),
    ("time-critical-delivery", ("Time-critical delivery", "限時配送", "限时配送"),
     ("A medical parcel needs to cross the harbour. Compare the final approach to a rooftop with the approach to a pier. Where might a building force a change to your delivery plan?",
      "一件醫療物資要送往對岸。比較飛抵天台與碼頭的最後一段航程，找出哪裏的樓宇可能令你改變配送計劃。",
      "一件医疗物资需要送到对岸。比较飞抵天台与码头的最后一段航程，找出哪里的楼宇可能让你改变配送计划。"), [("flight",1)]),
    ("water-and-land-routing", ("Over-water and over-land routing", "水上與陸上航線規劃", "水上与陆上航线规划"),
     ("Keep the origin and destination fixed. How much extra distance would you fly to reduce the part of the journey over land? Compare both paths from Central to Wan Chai.",
      "固定起點和終點。為減少飛越陸地的路段，你願意多飛多遠？比較中環至灣仔的兩條航線。",
      "固定起点和终点。为了减少飞越陆地的路段，你愿意多飞多远？比较中环至湾仔的两条航线。"), [("route",1)]),
    ("hill-fire", ("Hill-fire drone patrol", "山火無人機巡查", "山火无人机巡查"),
     ("Can one lookout see both sides of a ridge? Compare two Lion Rock trail sections and read the terrain profiles to find where a patrol loses sight of the far slope.",
      "一個觀察點能看見山脊兩側嗎？比較獅子山的兩段山徑，從地形剖面找出巡查時看不見對面山坡的位置。",
      "一个观察点能看见山脊两侧吗？比较狮子山的两段山径，从地形剖面找出巡查时看不见对面山坡的位置。"), [("trail",1)]),
    ("mountain-rescue", ("Mountain rescue", "山嶺搜救", "山岭搜救"),
     ("Staff a shift at Lion Rock. Can you complete each rescue within 35 minutes of the call?",
      "為獅子山的搜救服務編更。你能在每次接報後 35 分鐘內完成救援嗎？",
      "为狮子山的搜救服务排班。你能在每次接报后 35 分钟内完成救援吗？"), [("trail",0)]),
]
DISPATCH = ("Science Park drone dispatch", "科學園無人機配送", "科学园无人机配送")
LANDING_TITLE = ("Choose a simulation", "選擇教學模擬", "选择教学模拟")
EXPLORER = ("Hong Kong Map Explorer", "香港地圖漫遊", "香港地图漫游")
# Menu copy describes the first decision students can actually make in each lesson.
OPERATOR = ("Operator", "配送營運", "配送运营")
LAUNCH_CARDS = {
    "operator": ("operator", ("One drone, two bases, five days. Can faster deliveries pay for higher rent?",
                              "一架無人機，兩個基地選項，五天營運。加快配送能抵銷較高的租金嗎？",
                              "一架无人机，两个基地选项，五天运营。加快配送能抵销较高的租金吗？"),
                 ("Choose a base", "選擇基地", "选择基地")),
    "mountain-rescue": ("lion-rock", ("Staff Lion Rock, plan annual coverage across eight regions or run six connected rescue shifts.",
                                     "為獅子山搜救服務編更、規劃八區全年預算，或連續調派六更搜救工作。",
                                     "为狮子山搜救服务排班、规划八区全年预算，或连续调派六班搜救工作。"),
                        ("Manage a rescue service", "管理搜救服務", "管理搜救服务")),
    "dispatch": ("dispatch", ("Send the first lunch now or wait for a second order. Can you deliver both on time?",
                              "先送第一份午餐，還是等下一份備妥才出發？試試能否兩份都準時送到。",
                              "先送第一份午餐，还是等下一份备妥才出发？试试能否两份都准时送到。"),
                 ("Start dispatching", "開始調度", "开始调度")),
    "harbour-air-taxi": ("air-taxi", ("Choose a fare to Shenzhen or Macau. See how many seats you sell over three mornings.",
                                      "為深圳或澳門航班定價，看看三個早上的班次能售出多少座位。",
                                      "为深圳或澳门航班定价，看看三个早上的班次能售出多少座位。"),
                         ("Set a fare", "選定票價", "选定票价")),
    "harbour-light-show": ("light-show", ("Compare two evening forecasts. Run, delay or cancel the drone show over Victoria Harbour.",
                                          "比較兩個晚間時段的天氣預報，決定維港無人機表演如期上演、延遲還是取消。",
                                          "比较两个晚间时段的天气预报，决定维港无人机表演如期上演、推迟还是取消。"),
                           ("Plan the show", "安排演出", "安排演出")),
    "the-peak-show": ("repulse-bay", ("Choose a programme and a fleet for an illustrative show on Repulse Bay beach.",
                                     "為淺水灣泳灘的課堂示意演出選擇節目和機隊。",
                                     "为浅水湾泳滩的课堂示意演出选择节目和机队。"),
                      ("Design the show", "設計演出", "设计演出")),
}


def localized(words):
    return "".join(f'<span data-copy="{lang}" lang="{lang}">{escape(word)}</span>' for lang, word in zip(LANGS, words, strict=True))


def asset(name, root=PAGES):
    digest = sha256((root / name).read_text(encoding="utf-8").encode()).hexdigest()[:12]
    return f"{name}?v={digest}"


SUITE = DIST / "Harbour-Dispatch-Classroom.zip"
DOWNLOAD = f'<a class="class-download" href="../{SUITE.name}" download><span aria-hidden="true">↓</span> {localized(("Download classroom ZIP", "下載離線教學套件（ZIP）", "下载离线教学包（ZIP）"))}</a>'


DETAIL_SWITCH = (
    '<div class="detail-switch" role="group" id="detail-switch" aria-label="Detail level">'
    f'<button type="button" id="detail-simple" aria-pressed="true">{localized(("Simple", "簡易", "简易"))}</button>'
    f'<button type="button" id="detail-expert" aria-pressed="false">{localized(("Expert", "專家", "专家"))}</button></div>'
)


def page(title, content, lesson=False, extra_head="", landing=False, detail_switch=False):
    prefix = "../" if lesson else ""
    directory = f'<a data-nav href="../index.html">← {localized(DIRECTORY)}</a>' if lesson else ""
    switch = DETAIL_SWITCH if detail_switch else ""
    root = '<html lang="en" data-detail="simple">' if detail_switch else '<html lang="en">'
    return f"""<!doctype html>
{root}<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#102e2c"><title>{escape(title[0])} · Harbour Dispatch</title>
<link rel="stylesheet" href="{prefix}{asset('pages.css')}"><script defer src="{prefix}{asset('pages.js')}"></script>{extra_head}</head>
<body{' class="landing"' if landing else ''}><header><div class="bar"><a data-nav class="brand" href="{prefix}index.html">Harbour Dispatch</a>{directory}
<label>{localized(LANGUAGE)} <select id="language"><option value="en">English</option><option value="zh-HK">繁體中文</option><option value="zh-CN">简体中文</option></select></label>{switch}</div></header>
<main>{content}</main></body></html>
"""


def park_workspace():
    return ('<section id="park-show" data-map-src="../../index.html?place=outdoor-repulse-bay&amp;peakShow=1" '
            'aria-labelledby="park-show-title"></section>')


def show_workspace():
    chart = (PAGES / "harbour-light-show" / "locator.svg").read_text(encoding="utf-8")
    return ('<section id="performance" data-stage-src="../../index.html?showStage=1" '
            'aria-labelledby="performance-title"></section>'
            f'<template id="show-locator">{chart}</template>')


def launch_card(slug, title, prompt, href):
    cover, question, action = LAUNCH_CARDS.get(slug, ("explorer", prompt, ("Play", "開始", "开始")))
    extension = "svg" if cover == "lion-rock" else "webp"
    poster = f'<img class="cover cover-{cover}" src="covers/{cover}.{extension}" width="700" height="700" alt="">'
    if slug == "operator":
        poster = '<img class="cover" src="covers/operator.svg" width="700" height="700" alt="">'
    game = " data-game" if slug == "dispatch" else ""
    return f"""<li><a data-nav{game} href="{href}" class="launch-card" aria-labelledby="{slug}-title {slug}-action" aria-describedby="{slug}-question">
{poster}<div class="card-copy"><h2 id="{slug}-title">{localized(title)}</h2><p id="{slug}-question">{localized(question)}</p>
<span class="card-action" id="{slug}-action">{localized(action)} <span class="go" aria-hidden="true">→</span></span></div></a></li>"""


def rescue_nav(current_page):
    def item(href, label, current):
        selected = ' aria-current="page"' if current else ''
        return f'<a data-nav href="{href}"{selected}>{localized(label)}</a>'
    return ('<nav class="rescue-nav">' + item('index.html', SHIFT_LINK, current_page == 'index') +
            item('year.html', YEAR_LINK, current_page == 'year') +
            item('days.html', DAYS_LINK, current_page == 'days') + '</nav>')


def build_rescue_year(days=False):
    folder = PAGES / "mountain-rescue"
    page_name = 'days' if days else 'year'
    title = DAYS_TITLE if days else YEAR_TITLE
    styles = ("exercise.css", "year.css") + (("days.css",) if days else ()) + ("class.css",)
    scripts = (*YEAR_SCRIPTS[:-1], *DAYS_SCRIPTS, YEAR_SCRIPTS[-1]) if days else YEAR_SCRIPTS
    head = "".join(f'<link rel="stylesheet" href="{asset(css, folder)}">' for css in styles)
    head += f'<script defer src="../../{asset("study-data.js", DIST)}"></script>'
    head += "".join(f'<script defer src="{asset(name, folder)}"></script>' for name in scripts)
    content = (rescue_nav(page_name) + f'<h1>{localized(title)}</h1>'
               '<div id="year"><section id="year-desk"></section>'
               '<section class="panel" id="year-map" hidden><div id="year-follow"></div>'
               '<iframe loading="lazy" id="lesson-map" data-initial="rescue-year" title="Rescue"></iframe>'
               '<a hidden id="full-map" href="../../index.html?place=rescue-year"></a>'
               '<small id="year-credit"></small></section></div><p id="year-note"></p>')
    (folder / f'{page_name}.html').write_bytes(page(title, content, lesson=True, extra_head=head).encode())


def build(rescue_only=False):
    # The hosted file also runs by itself. Keep it outside the curated classroom ZIP.
    operator_download = ('<a class="class-download" href="operator/index.html" download="Operator.html">'
                         '<span aria-hidden="true">↓</span> '
                         + localized(("Offline Operator (HTML)", "離線配送營運（HTML）", "离线配送运营（HTML）")) + '</a>')
    directory = [f'<div class="menu-heading"><h1>{localized(LANDING_TITLE)}</h1>{DOWNLOAD}{operator_download}</div>',
                 '<div style="display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin:0 0 18px;padding:14px 18px;background:#103b39;border-radius:14px"><a data-nav href="drone-show-manager/index.html" style="flex:1 1 280px;color:white;text-decoration:none"><strong style="font-size:1.22rem"><span data-copy="en" lang="en">Hong Kong Drone Show Manager</span><span data-copy="zh-HK" lang="zh-HK">香港無人機表演經理</span><span data-copy="zh-CN" lang="zh-CN">香港无人机表演经理</span> →</strong><br><span style="color:#c3ece0"><span data-copy="en" lang="en">Victoria Harbour · Repulse Bay · Run a company</span><span data-copy="zh-HK" lang="zh-HK">維港 · 淺水灣 · 經營公司</span><span data-copy="zh-CN" lang="zh-CN">维港 · 浅水湾 · 经营公司</span></span></a><a href="drone-show-manager/Show-Manager-Classroom-Guide.pdf" style="color:#ffdf90;padding:8px 0"><span data-copy="en" lang="en">Classroom guide (PDF)</span><span data-copy="zh-HK" lang="zh-HK">課堂指引（PDF）</span><span data-copy="zh-CN" lang="zh-CN">课堂指引（PDF）</span></a></div>',
                 '<ul class="launch-grid">', launch_card("dispatch", DISPATCH, None, "../index.html"),
                 launch_card("operator", OPERATOR, None, "operator/index.html")]
    previews = []
    for slug, title, prompt, views in LESSONS:
        playable = slug in LESSON_SCRIPTS or (PAGES / slug / "exercise.js").is_file()
        if playable:
            directory.append(launch_card(slug, title, prompt, f"{slug}/index.html"))
        else:
            previews.append(f'<li><a data-nav href="{slug}/index.html">{localized(title)}<span aria-hidden="true">→</span></a></li>')
        if rescue_only and slug != "mountain-rescue":
            continue
        kind, index = views[0]
        place = f"study-{kind}-{index}"
        taxi = playable and slug == "harbour-air-taxi"
        switches = ""
        if len(views) > 1:
            buttons = "".join(f'<button type="button" data-place="study-{k}-{i}" aria-pressed="{str(n==0 and not taxi).lower()}">{localized(VIEWS[k])}</button>' for n,(k,i) in enumerate(views))
            switches = f'<div class="switches">{buttons}</div>'
        extra_head = ""
        show = slug == "harbour-light-show"
        park = slug == "the-peak-show"
        if playable:
            scripts = "".join(f'<script defer src="{asset(name, PAGES / slug)}"></script>'
                              for name in LESSON_SCRIPTS.get(slug, ("exercise.js",)))
            extra_head = f'<link rel="stylesheet" href="{asset("exercise.css", PAGES / slug)}">{scripts}'
        frame = f'<iframe id="lesson-map" title="{escape(title[0])}" data-initial="{place}"></iframe>'
        workspace = switches + frame
        footer = f"""
<footer class="full"><a data-game id="full-map" href="../../index.html?place={place}#scene">{localized(MAP_LINK)} ↗</a>
<small>{localized(("Map data © OpenStreetMap contributors and Hong Kong Lands Department.","地圖資料 © OpenStreetMap 貢獻者及香港地政總署。","地图数据 © OpenStreetMap 贡献者及香港地政总署。"))}</small></footer>"""
        if slug == "mountain-rescue":
            extra_head = (f'<script defer src="../../{asset("study-data.js", DIST)}"></script>' + extra_head
                          + f'<link rel="stylesheet" href="{asset("class.css", PAGES / slug)}">')
            frame = frame.replace('<iframe ', '<iframe loading="lazy" ')
            footer = footer.replace('#scene', '&amp;rescue=1#scene')
            workspace = ('<section id="rescue"><div id="desk"></div>'
                         '<section id="terrain" hidden><div id="follow"></div>'
                         f'{frame}{footer}</section></section>')
            footer = ""
        case_picker = ""
        if show:
            workspace = show_workspace()
            footer = ""
        if park:
            workspace = park_workspace()
            footer = ""
        if taxi:
            styles = ("market.css", "airport-map.css")
            scripts = ("market.js", "market-copy.js", "airport-region.js", "airport-map.js")
            extra_head = "".join(f'<link rel="stylesheet" href="{asset(name, PAGES / slug)}">' for name in styles)
            extra_head += "".join(f'<script defer src="{asset(name, PAGES / slug)}"></script>' for name in scripts)
            planner_title = ("Advanced timetable planner", "進階班次規劃", "进阶班次规划")
            market = '<section id="airport-market"></section>'
            planner = (f'<a data-nav href="index.html">← {localized(title)}</a><h1>{localized(planner_title)}</h1>'
                       f'{market}')
            planner_head = extra_head + f'<script defer src="{asset("market-desk.js", PAGES / slug)}"></script>'
            (PAGES / slug / "planner.html").write_bytes(page(planner_title, planner, lesson=True, extra_head=planner_head).encode())
            for name in ("fare-shift.js", "flight-window.js", "pricing.js"):
                extra_head += f'<script defer src="{asset(name, PAGES / slug)}"></script>'
            case_picker = (
                '<details class="scenario-fold" id="fare-scenario" open><summary>'
                '<span id="fare-scenario-name">Hong Kong → Shenzhen</span>'
                '<span id="fare-scenario-meta">Three-morning profit challenge</span></summary>'
                f'<fieldset class="pricing-cases"><legend>{localized(("Choose a case", "選擇個案", "选择案例"))}</legend>'
                '<div class="pricing-case-buttons">'
                '<button type="button" data-case-route="SZX" aria-controls="airport-market" aria-pressed="true">'
                f'{localized(("Hong Kong → Shenzhen", "香港 → 深圳", "香港 → 深圳"))}</button>'
                '<button type="button" data-case-route="MFM" aria-controls="airport-market" aria-pressed="false">'
                f'{localized(("Hong Kong → Macau", "香港 → 澳門", "香港 → 澳门"))}</button></div></fieldset></details>'
            )
            workspace = (f'{market}<p class="pricing-links"><a data-nav href="planner.html">{localized(planner_title)}</a></p>')
            footer = ""
        heading = f'<span class="status">{localized(PLAYABLE if playable else PREVIEW)}</span><h1>{localized(title)}</h1>'
        if taxi:
            heading = f'<div class="fare-page-heading"><div>{heading}</div>{case_picker}</div>'
        if slug == "mountain-rescue":
            build_rescue_year()
            build_rescue_year(days=True)
            heading = rescue_nav('index') + heading
        content = f"""{heading}
<p class="lead">{localized(prompt)}</p>{workspace}{footer}"""
        dest = PAGES / slug / "index.html"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(page(title, content, lesson=True, extra_head=extra_head, detail_switch=show or taxi or park).encode())
    explore_copy = ("Follow a ferry across Victoria Harbour or look out from The Peak. Explore freely in 2D, 3D or first person.",
                    "跟隨渡輪橫過維港，或從山頂眺望兩岸。以平面、立體或第一身視角自由探索。",
                    "跟随渡轮横过维港，或从山顶眺望两岸。以平面、立体或第一人称视角自由探索。")
    directory.extend(["</ul>", f"""<a data-nav href="../explore.html" class="explorer-link" aria-labelledby="explorer-title">
<div class="explorer-copy"><h2 id="explorer-title">{localized(EXPLORER)}</h2><p>{localized(explore_copy)}</p>
<span class="explorer-action">{localized(("Explore the map","探索地圖","探索地图"))} <span aria-hidden="true">→</span></span></div></a>""",
                      '<small class="map-credit">© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · '
                      '<a href="https://esa-worldcover.org/en">ESA WorldCover 2021</a> '
                      '(<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>) · Mapzen/SRTM</small>',
                      '<details class="preview-list"><summary>',
                      f'<span>{localized(("Map previews","地圖預覽","地图预览"))}</span><span class="summary-icon" aria-hidden="true">+</span></summary>',
                      '<ul class="catalog">', *previews, "</ul></details>"])
    landing_style = f'<link rel="stylesheet" href="{asset("landing.css")}">'
    (PAGES / "index.html").write_bytes(page(LANDING_TITLE, "\n".join(directory), landing=True, extra_head=landing_style).encode())


def weather_preview(path):
    """One directly playable file for a class that only needs the weather round."""
    _, title, prompt, _ = next(lesson for lesson in LESSONS if lesson[0] == "harbour-light-show")
    folder = PAGES / "harbour-light-show"
    game = (DIST / "Harbour-Dispatch-Split-Shift.html").read_text(encoding="utf-8")
    game = game.replace("<html ", "<html data-show-stage ", 1)
    map_data = json.dumps(game, ensure_ascii=False).replace("<", "\\u003c")
    css = (PAGES / "pages.css").read_text(encoding="utf-8") + "\n" + (folder / "exercise.css").read_text(encoding="utf-8")
    scripts = "\n".join(f"<script>{p.read_text(encoding='utf-8')}</script>"
                        for p in (PAGES / "pages.js", folder / "economics.js", folder / "festival.js", folder / "performance.js"))
    html = f"""<!doctype html>
<html lang="en" data-detail="simple"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title[0])}</title><style>{css}</style></head><body>
<header><div class="bar"><span class="brand">Harbour Dispatch</span><label>{localized(LANGUAGE)}
<select id="language"><option value="en">English</option><option value="zh-HK">繁體中文</option><option value="zh-CN">简体中文</option></select></label>{DETAIL_SWITCH}</div></header>
<main><span class="status">{localized(PLAYABLE)}</span><h1>{localized(title)}</h1><p class="lead">{localized(prompt)}</p>
{show_workspace()}</main>
<script type="application/json" id="offline-show-map">{map_data}</script>{scripts}</body></html>"""
    path.write_text(html, encoding="utf-8")


def _zip_members(path):
    with zipfile.ZipFile(path) as bundle:
        return {info.filename: bundle.read(info.filename) for info in bundle.infolist()}


def _write_zip(path, members):
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as bundle:
        for name in sorted(members):
            # A rebuild of the same members should keep a stable order.
            bundle.writestr(zipfile.ZipInfo(name), members[name], compress_type=zipfile.ZIP_DEFLATED)


def offline_map_has_peak_camera(html):
    # The place bookmark is not enough. The show needs the Look up camera.
    return "peakShow" in html and "peakLookUp" in html and "peak-show-orbit" in html


def archive(path):
    # The classroom ZIP is a curated offline package, not a copy of dist/simulations.
    # Rebuilding it from the hosted lessons drops the air-taxi tutorial and replaces
    # the offline light show, air taxi, and map.
    if not path.is_file():
        raise SystemExit(f"{path.name} is curated. Refusing to create it from hosted lessons.")
    members = _zip_members(path)
    if "simulations/harbour-air-taxi/tutorial.html" not in members:
        raise SystemExit(f"{path.name} is missing the curated air-taxi tutorial. Refusing to rebuild it from hosted lessons.")
    game = members["Harbour-Dispatch-Split-Shift.html"].decode("utf-8")
    if "blue-house-wan-chai" in game:
        raise SystemExit("Refusing to publish a classroom map that contains Blue House.")
    peak_names = [name for name in members if name.startswith("simulations/the-peak-show/")]
    if not offline_map_has_peak_camera(game):
        if peak_names:
            raise SystemExit("The classroom map has no Peak camera. Not publishing an offline Peak page against it.")
        return
    for name in peak_names:
        del members[name]
    peak = PAGES / "the-peak-show"
    for file in sorted(peak.iterdir()):
        if not file.is_file():
            continue
        content = file.read_bytes()
        if file.suffix == ".html":
            html = content.decode("utf-8").replace(DOWNLOAD, "")
            html = html.replace(
                'data-map-src="../../index.html?place=outdoor-repulse-bay&amp;peakShow=1"',
                'data-map-src="../../Harbour-Dispatch-Split-Shift.html?place=outdoor-repulse-bay&amp;peakShow=1"',
            )
            if 'data-map-src="../../Harbour-Dispatch-Split-Shift.html?place=outdoor-repulse-bay&amp;peakShow=1"' not in html:
                raise SystemExit("The offline Peak page does not point at the classroom map.")
            content = html.encode("utf-8")
        members[f"simulations/the-peak-show/{file.name}"] = content
    _write_zip(path, members)


def rescue_preview(path):
    """Build a review copy. Never replace the release seed or its older classroom map."""
    if (path.resolve() == SUITE.resolve() or path.suffix.lower() != ".zip"
            or (path.exists() and path.name.lower() in {"lion-rock-classroom.zip", "mountain-rescue-year-classroom.zip", "mountain-rescue-three-days-classroom.zip", "mountain-rescue-missions-classroom.zip", "mountain-rescue-readiness-classroom.zip", "mountain-rescue-release-candidate.zip"})):
        raise SystemExit("Choose a separate review ZIP.")
    members = _zip_members(SUITE)
    path.parent.mkdir(parents=True, exist_ok=True)
    # Run the normal offline builder in isolation. It writes both entry points and the standalone.
    with tempfile.TemporaryDirectory(dir=DIST.parent) as tmp:
        stage = Path(tmp)
        for name in ("index.html", "build_offline.py"):
            copyfile(DIST.parent / name, stage / name)
        shutil.copytree(DIST, stage / "dist", ignore=shutil.ignore_patterns(
            "Harbour-Dispatch-Split-Shift.html", SUITE.name, "simulations"))
        subprocess.run([sys.executable, "-B", "build_offline.py"], cwd=stage, check=True)
        members["Mountain-Rescue-Map.html"] = (stage / "dist/Harbour-Dispatch-Split-Shift.html").read_bytes()
    members.update(rescue_members(DIST, members["simulations/index.html"]))
    _write_zip(path, members)


def rescue_members(dist, original_menu):
    """Only the two replacements and lesson assets. The caller supplies the separate rescue map."""
    slug = "mountain-rescue"
    _, title, prompt, _ = next(item for item in LESSONS if item[0] == slug)
    menu = original_menu.decode("utf-8")
    link = f'<li><a data-nav href="{slug}/index.html">'
    if menu.count(link) != 1 or menu.count('<ul class="launch-grid">') != 1:
        raise ValueError("Unexpected classroom menu")
    start = menu.index(link)
    menu = menu[:start] + menu[menu.index("</li>", start) + 5:]
    end = menu.index("</ul>", menu.index('<ul class="launch-grid">'))
    card = launch_card(slug, title, prompt, f"{slug}/index.html")
    members = {"simulations/index.html": (menu[:end] + card + menu[end:]).encode()}
    members["simulations/covers/lion-rock.svg"] = (dist / "simulations" / "covers/lion-rock.svg").read_bytes()
    members["study-data.js"] = (dist / "study-data.js").read_bytes()
    for name in ("index.html", "exercise.css", "class.css", *LESSON_SCRIPTS[slug], "year.html", "year.css", *YEAR_SCRIPTS,
                 "days.html", "days.css", *DAYS_SCRIPTS):
        content = (dist / "simulations" / slug / name).read_bytes()
        if name.endswith(".html"):
            if content.count(b"../../index.html?place=") != 1:
                raise ValueError(f"Expected exactly one map link in {name}")
            content = content.replace(b"../../index.html?place=", b"../../Mountain-Rescue-Map.html?place=")
        members[f"simulations/{slug}/{name}"] = content
    return members


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, help="also write a self-contained ZIP")
    parser.add_argument("--weather-preview", type=Path, help="also write the self-contained playable light show")
    parser.add_argument("--rescue-preview", type=Path, help="build just the rescue lesson, menu and a separate review ZIP")
    args = parser.parse_args()
    if args.rescue_preview:
        build(rescue_only=True)
        rescue_preview(args.rescue_preview)
        sys.exit(0)
    build()
    archive(SUITE)
    if args.archive and args.archive.resolve() != SUITE.resolve():
        copyfile(SUITE, args.archive)
    if args.weather_preview:
        weather_preview(args.weather_preview)

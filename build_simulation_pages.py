"""Build independently linkable classroom pages around the shared Harbour Dispatch map."""
import json
from hashlib import sha256
from shutil import copyfile
from html import escape
from pathlib import Path
import argparse
import zipfile

DIST = Path(__file__).resolve().parent / "dist"
PAGES = DIST / "simulations"
LANGS = ("en", "zh-HK", "zh-CN")
DIRECTORY = ("Teaching simulations", "教學模擬", "教学模拟")
LANGUAGE = ("Language", "語言", "语言")
PREVIEW = ("Map preview", "地圖預覽", "地图预览")
PLAYABLE = ("Playable simulation", "可遊玩的模擬", "可游玩的模拟")
MAP_LINK = ("Open full map", "開啟完整地圖", "打开完整地图")
# These lessons also use the embedded map's data in their own controls.
LESSON_MAP_SCRIPTS = {
    "harbour-light-show": ("marine-data.js", "marine.js", "study-data.js", "teaching-studies.js"),
}
LESSON_SCRIPTS = {
    "harbour-air-taxi": ("shift.js", "exercise.js"),
    "harbour-light-show": ("economics.js", "exercise.js", "festival.js", "performance.js"),
}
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
     ("Who will fly at each fare? Predict which price will earn more profit, then test both with the same passengers.",
      "在兩種票價下，哪些乘客會訂位？先估計哪個票價能帶來較高利潤，再用相同的乘客測試兩種票價。",
      "在两种票价下，哪些乘客会订座？先估计哪个票价能带来较高利润，再用相同的乘客测试两种票价。"), [("flight",0),("parcel",2)]),
    ("harbour-light-show", ("Victoria Harbour drone light show", "維港無人機燈光表演", "维港无人机灯光表演"),
     ("Book one to three festival nights on Victoria Harbour. Each evening, weigh the weather odds and commit to running, waiting or cancelling before the conditions are revealed.",
      "籌辦一至三晚的維港節慶演出。每晚衡量天氣機率，在揭曉實際情況前決定如期演出、延遲或取消。",
      "筹办一至三晚的维港节庆演出。每晚权衡天气概率，在揭晓实际情况前决定如期演出、延迟或取消。"), [("show",1)]),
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
     ("A walker is out of sight on Lion Rock. Compare the scout’s direct sightline with the ground team’s walk. How much farther must the team travel along the trail?",
      "獅子山上一名行山人士不在視線範圍內。比較偵察機的直線視距與地面隊的步行路線。地面隊沿山徑要多走多遠？",
      "狮子山上一名徒步者不在视线范围内。比较侦察机的直线视距与地面队的步行路线。地面队沿山径要多走多远？"), [("trail",0)]),
]
DISPATCH = ("Science Park drone dispatch", "科學園無人機配送", "科学园无人机配送")
DISPATCH_PROMPT = ("Run a lunch shift in Tolo Harbour. Decide when to send each order and balance delivery times against profit.",
                   "安排吐露港的午餐配送班次，決定何時出發，平衡送達時間與利潤。",
                   "安排吐露港的午餐配送班次，决定何时出发，平衡送达时间与利润。")


def localized(words):
    return "".join(f'<span data-copy="{lang}" lang="{lang}">{escape(word)}</span>' for lang, word in zip(LANGS, words, strict=True))


def asset(name, root=PAGES):
    digest = sha256((root / name).read_text(encoding="utf-8").encode()).hexdigest()[:12]
    return f"{name}?v={digest}"


SUITE = DIST / "Harbour-Dispatch-Classroom.zip"
DOWNLOAD = f'<p><a href="../{SUITE.name}" download>{localized(("Download all simulations and the map for offline use (ZIP)", "下載所有模擬及地圖供離線使用（ZIP）", "下载所有模拟及地图供离线使用（ZIP）"))}</a></p>'


def page(title, content, lesson=False, extra_head=""):
    prefix = "../" if lesson else ""
    directory = f'<a data-nav href="../index.html">← {localized(DIRECTORY)}</a>' if lesson else ""
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#102e2c"><title>{escape(title[0])} · Harbour Dispatch</title>
<link rel="stylesheet" href="{prefix}{asset('pages.css')}"><script defer src="{prefix}{asset('pages.js')}"></script>{extra_head}</head>
<body><header><div class="bar"><a data-nav class="brand" href="{prefix}index.html">Harbour Dispatch</a>{directory}
<label>{localized(LANGUAGE)} <select id="language"><option value="en">English</option><option value="zh-HK">繁體中文</option><option value="zh-CN">简体中文</option></select></label></div></header>
<main>{content}</main></body></html>
"""


def build():
    featured = f"""<a class="featured" data-nav data-game href="../index.html">
<div><span class="status">{localized(PLAYABLE)}</span><h2>{localized(DISPATCH)}</h2><p>{localized(DISPATCH_PROMPT)}</p></div>
<img src="../science-landmark.webp" alt="" width="840" height="400"><span aria-hidden="true" class="arrow">↗</span></a>"""
    directory = [f'<h1>{localized(DIRECTORY)}</h1>',
                 f'<p><a data-nav href="../explore.html">{localized(("Hong Kong Map Explorer", "香港地圖漫遊", "香港地图漫游"))} →</a></p>',
                 f'<h2 class="section-title">{localized(("Playable simulations","可遊玩的模擬","可游玩的模拟"))}</h2>',
                 featured, '<ul class="catalog">']
    previews = []
    for slug, title, prompt, views in LESSONS:
        playable = (PAGES / slug / "exercise.js").is_file()
        links = directory if playable else previews
        links.append(f'<li><a data-nav href="{slug}/index.html">{localized(title)}<span aria-hidden="true">→</span></a></li>')
        kind, index = views[0]
        place = f"study-{kind}-{index}"
        taxi = playable and slug == "harbour-air-taxi"
        switches = ""
        if len(views) > 1:
            buttons = "".join(f'<button type="button" data-place="study-{k}-{i}" aria-pressed="{str(n==0 and not taxi).lower()}">{localized(VIEWS[k])}</button>' for n,(k,i) in enumerate(views))
            if taxi:
                label = localized(("Live shift map", "班次即時地圖", "班次实时地图"))
                buttons = f'<button type="button" data-place="dispatch" data-study="{place}" aria-pressed="true">{label}</button>' + buttons
            switches = f'<div class="switches">{buttons}</div>'
        extra_head = ""
        exercise = ""
        show = slug == "harbour-light-show"
        if playable:
            dependencies = "".join(f'<script defer src="../../{asset(name, DIST)}"></script>'
                                   for name in LESSON_MAP_SCRIPTS.get(slug, ()))
            scripts = "".join(f'<script defer src="{asset(name, PAGES / slug)}"></script>'
                              for name in LESSON_SCRIPTS.get(slug, ("exercise.js",)))
            extra_head = f'<link rel="stylesheet" href="{asset("exercise.css", PAGES / slug)}">{dependencies}{scripts}'
            if show:
                traffic = localized(("Optional ferry timing exercise and map", "選做：渡輪時間練習及地圖", "选做：渡轮时间练习及地图"))
                exercise = ('<section id="performance" aria-labelledby="performance-title"></section>'
                            f'<details class="traffic-study"><summary>{traffic}</summary>'
                            '<section id="show-exercise" aria-labelledby="booking-title"></section>')
        initial = "dispatch" if taxi else place
        tutorial_title = ("Victoria Harbour dispatch tutorial", "維港調度教學", "维港调度教程")
        frame_title = tutorial_title[0] if taxi else title[0]
        frame = f'<iframe id="lesson-map" title="{escape(frame_title)}" data-initial="{initial}"' + (' loading="lazy"' if show else '') + '></iframe>'
        workspace = exercise + switches + frame
        if taxi:
            workspace = ('<section id="lesson-exercise"><section id="taxi-live" aria-labelledby="shift-title">'
                         '<div class="shift-layout"><div id="shift-console"></div><div class="shift-geography">'
                         f'{switches}{frame}</div></div><div id="shift-record"></div></section></section>')
        footer = f"""
<footer class="full"><a data-game id="full-map" href="../../index.html?place={place}#scene">{localized(MAP_LINK)} ↗</a>
<small>{localized(("Map data © OpenStreetMap contributors and Hong Kong Lands Department.","地圖資料 © OpenStreetMap 貢獻者及香港地政總署。","地图数据 © OpenStreetMap 贡献者及香港地政总署。"))}</small></footer>"""
        case_picker = ""
        if taxi:
            tutorial = (f'<a data-nav href="index.html">← {localized(title)}</a>'
                        f'<h1>{localized(tutorial_title)}</h1>{workspace}{footer}')
            (PAGES / slug / "tutorial.html").write_bytes(page(tutorial_title, tutorial, lesson=True, extra_head=extra_head).encode())
            styles = ("market.css", "airport-map.css")
            scripts = ("market.js", "market-copy.js", "airport-region.js", "airport-map.js")
            extra_head = "".join(f'<link rel="stylesheet" href="{asset(name, PAGES / slug)}">' for name in styles)
            extra_head += "".join(f'<script defer src="{asset(name, PAGES / slug)}"></script>' for name in scripts)
            planner_title = ("Advanced timetable planner", "進階班次規劃", "进阶班次规划")
            market = '<section id="airport-market"></section>'
            tutorial_link = f'<a data-nav href="tutorial.html">{localized(tutorial_title)}</a>'
            planner = (f'<a data-nav href="index.html">← {localized(title)}</a><h1>{localized(planner_title)}</h1>'
                       f'{market}<p>{tutorial_link}</p>')
            planner_head = extra_head + f'<script defer src="{asset("market-desk.js", PAGES / slug)}"></script>'
            (PAGES / slug / "planner.html").write_bytes(page(planner_title, planner, lesson=True, extra_head=planner_head).encode())
            extra_head += f'<script defer src="{asset("pricing.js", PAGES / slug)}"></script>'
            case_picker = (
                f'<fieldset class="pricing-cases"><legend>{localized(("Choose a case", "選擇個案", "选择案例"))}</legend>'
                '<div class="pricing-case-buttons">'
                '<button type="button" data-case-route="SZX" aria-controls="airport-market" aria-pressed="true">'
                f'{localized(("Hong Kong → Shenzhen", "香港 → 深圳", "香港 → 深圳"))}</button>'
                '<button type="button" data-case-route="MFM" aria-controls="airport-market" aria-pressed="false">'
                f'{localized(("Hong Kong → Macau", "香港 → 澳門", "香港 → 澳门"))}</button></div></fieldset>'
            )
            workspace = (f'{market}<p class="pricing-links"><a data-nav href="planner.html">{localized(planner_title)}</a>'
                         f' {tutorial_link}</p>')
            footer = ""
        content = f"""<span class="status">{localized(PLAYABLE if playable else PREVIEW)}</span><h1>{localized(title)}</h1>{case_picker}
<p class="lead">{localized(prompt)}</p>{workspace}{footer}"""
        dest = PAGES / slug / "index.html"
        if show:
            content += "</details>"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(page(title, content, lesson=True, extra_head=extra_head).encode())
    directory.extend(["</ul>", f'<h2 class="section-title">{localized(("Map previews","地圖預覽","地图预览"))}</h2>',
                      '<ul class="catalog">', *previews, "</ul>", DOWNLOAD])
    (PAGES / "index.html").write_bytes(page(DIRECTORY, "\n".join(directory)).encode())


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
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title[0])}</title><style>{css}</style></head><body>
<header><div class="bar"><span class="brand">Harbour Dispatch</span><label>{localized(LANGUAGE)}
<select id="language"><option value="en">English</option><option value="zh-HK">繁體中文</option><option value="zh-CN">简体中文</option></select></label></div></header>
<main><span class="status">{localized(PLAYABLE)}</span><h1>{localized(title)}</h1><p class="lead">{localized(prompt)}</p>
<section id="performance" aria-labelledby="performance-title"></section></main>
<script type="application/json" id="offline-show-map">{map_data}</script>{scripts}</body></html>"""
    path.write_text(html, encoding="utf-8")


def archive(path):
    # All lessons share one offline map and the light show uses the same ferry forecast.
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as bundle:
        def write(name, content):
            # A rebuild of the same site should produce the same public download.
            bundle.writestr(zipfile.ZipInfo(name), content, compress_type=zipfile.ZIP_DEFLATED)

        game = (DIST / "Harbour-Dispatch-Split-Shift.html").read_text(encoding="utf-8")
        write("Harbour-Dispatch-Split-Shift.html", game.replace('href="https://kochiuyu.github.io/harbour-dispatch/dist/simulations/index.html"', 'href="simulations/index.html"'))
        write("science-landmark.webp", (DIST / "science-landmark.webp").read_bytes())
        for name in sorted({name for scripts in LESSON_MAP_SCRIPTS.values() for name in scripts}):
            write(name, (DIST / name).read_text(encoding="utf-8"))
        write("index.html", '<!doctype html><html lang="en"><meta charset="utf-8"><title>Harbour Dispatch</title><meta http-equiv="refresh" content="0;url=simulations/index.html"><a href="simulations/index.html">Teaching simulations</a></html>')
        for file in sorted(PAGES.rglob("*")):
            if file.is_file():
                name = file.relative_to(DIST).as_posix()
                if file.suffix == ".html":
                    html = file.read_text(encoding="utf-8")
                    html = html.replace(DOWNLOAD, "")
                    html = html.replace('href="../explore.html"', 'href="../Harbour-Dispatch-Split-Shift.html?explore=1"')
                    html = html.replace('data-game href="../index.html', 'data-game href="../Harbour-Dispatch-Split-Shift.html')
                    html = html.replace('id="full-map" href="../../index.html?', 'id="full-map" href="../../Harbour-Dispatch-Split-Shift.html?')
                    write(name, html)
                else:
                    write(name, file.read_text(encoding="utf-8") if file.suffix in (".js", ".css") else file.read_bytes())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, help="also write a self-contained ZIP")
    parser.add_argument("--weather-preview", type=Path, help="also write the self-contained playable light show")
    args = parser.parse_args()
    build()
    archive(SUITE)
    if args.archive and args.archive.resolve() != SUITE.resolve():
        copyfile(SUITE, args.archive)
    if args.weather_preview:
        weather_preview(args.weather_preview)

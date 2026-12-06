"""Build independently linkable classroom pages around the shared Harbour Dispatch map."""
from hashlib import sha256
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
VIEWS = {
    "show": ("Spectator views and ferries", "觀眾視角與渡輪", "观众视角与渡轮"),
    "flight": ("Pier and rooftop approaches", "碼頭與天台進場", "码头与天台进场"),
    "parcel": ("Waterfront sites", "海濱選址", "海滨选址"),
    "route": ("Water and land routes", "水面與陸地航線", "水面与陆地航线"),
    "trail": ("Ridge and trail profiles", "山脊視線與山徑剖面", "山脊视线与山径剖面"),
}
# Each entry owns its page, learning question and initial map view.
LESSONS = [
    ("harbour-air-taxi", ("Harbour eVTOL network", "維港電動垂直升降航線", "维港电动垂直起降航线"),
     ("Which arrival site would you use for a harbour air taxi? Compare the pier and rooftop approaches, then check how far passengers would travel from an MTR exit.",
      "你會選哪個地點讓維港空中的士降落？比較碼頭與天台的進場剖面，再查看乘客從港鐵出口到場地的距離。",
      "你会选择哪个地点让维港空中出租车降落？比较码头与天台的进场剖面，再查看乘客从港铁出口到场地的距离。"), [("flight",0),("parcel",2)]),
    ("harbour-light-show", ("Victoria Harbour drone light show", "維港無人機燈光表演", "维港无人机灯光表演"),
     ("How does the same formation look from opposite shores? Change its height, switch between Central and the Avenue of Stars, and move the clock until a ferry passes underneath.",
      "同一編隊在兩岸看起來有何不同？調整高度，切換中環與星光大道的視角，再撥動時間直到渡輪駛過編隊下方。",
      "同一编队在两岸看起来有何不同？调整高度，切换中环与星光大道的视角，再拨动时间直到渡轮驶过编队下方。"), [("show",1)]),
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


def asset(name):
    digest = sha256((PAGES / name).read_text(encoding="utf-8").encode()).hexdigest()[:12]
    return f"{name}?v={digest}"


def page(title, content, lesson=False):
    prefix = "../" if lesson else ""
    directory = f'<a data-nav href="../index.html">← {localized(DIRECTORY)}</a>' if lesson else ""
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#102e2c"><title>{escape(title[0])} · Harbour Dispatch</title>
<link rel="stylesheet" href="{prefix}{asset('pages.css')}"><script defer src="{prefix}{asset('pages.js')}"></script></head>
<body><header><div class="bar"><a data-nav class="brand" href="{prefix}index.html">Harbour Dispatch</a>{directory}
<label>{localized(LANGUAGE)} <select id="language"><option value="en">English</option><option value="zh-HK">繁體中文</option><option value="zh-CN">简体中文</option></select></label></div></header>
<main>{content}</main></body></html>
"""


def build():
    intro = ("Choose a simulation for your class. Drone dispatch is playable. The other eight pages offer interactive map previews for the planned simulations.",
             "選擇課堂模擬。無人機配送已可遊玩，其餘八個頁面提供規劃中模擬的互動地圖預覽。",
             "选择课堂模拟。无人机配送已可游玩，其余八个页面提供规划中模拟的互动地图预览。")
    featured = f"""<a class="featured" data-nav data-game href="../index.html">
<div><span class="status">{localized(PLAYABLE)}</span><h2>{localized(DISPATCH)}</h2><p>{localized(DISPATCH_PROMPT)}</p></div>
<img src="../science-landmark.webp" alt="" width="840" height="400"><span aria-hidden="true" class="arrow">↗</span></a>"""
    directory = [f'<h1>{localized(DIRECTORY)}</h1><p class="lead">{localized(intro)}</p>', featured,
                 f'<h2 class="section-title">{localized(("Map previews","地圖預覽","地图预览"))}</h2><ul class="catalog">']
    for slug, title, prompt, views in LESSONS:
        directory.append(f'<li><a data-nav href="{slug}/index.html">{localized(title)}<span aria-hidden="true">→</span></a></li>')
        kind, index = views[0]
        place = f"study-{kind}-{index}"
        switches = ""
        if len(views) > 1:
            buttons = "".join(f'<button type="button" data-place="study-{k}-{i}" aria-pressed="{str(n==0).lower()}">{localized(VIEWS[k])}</button>' for n,(k,i) in enumerate(views))
            switches = f'<div class="switches">{buttons}</div>'
        content = f"""<span class="status">{localized(PREVIEW)}</span><h1>{localized(title)}</h1>
<p class="lead">{localized(prompt)}</p>{switches}
<iframe id="lesson-map" title="{escape(title[0])}" data-initial="{place}"></iframe>
<footer class="full"><a data-game id="full-map" href="../../index.html?place={place}#scene">{localized(MAP_LINK)} ↗</a>
<small>{localized(("Map data © OpenStreetMap contributors and Hong Kong Lands Department.","地圖資料 © OpenStreetMap 貢獻者及香港地政總署。","地图数据 © OpenStreetMap 贡献者及香港地政总署。"))}</small></footer>"""
        dest = PAGES / slug / "index.html"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(page(title, content, lesson=True).encode())
    directory.append("</ul>")
    (PAGES / "index.html").write_bytes(page(DIRECTORY, "\n".join(directory)).encode())


def archive(path):
    # The bundle shares one offline map between all eight previews and the playable desk.
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as bundle:
        game = (DIST / "Harbour-Dispatch-Split-Shift.html").read_text(encoding="utf-8")
        bundle.writestr("Harbour-Dispatch-Split-Shift.html", game.replace('href="https://kochiuyu.github.io/harbour-dispatch/dist/simulations/index.html"', 'href="simulations/index.html"'))
        bundle.write(DIST / "science-landmark.webp","science-landmark.webp")
        bundle.writestr("index.html", '<!doctype html><html lang="en"><meta charset="utf-8"><title>Harbour Dispatch</title><meta http-equiv="refresh" content="0;url=simulations/index.html"><a href="simulations/index.html">Teaching simulations</a></html>')
        for file in sorted(PAGES.rglob("*")):
            if file.is_file():
                name = file.relative_to(DIST).as_posix()
                if file.suffix == ".html":
                    html = file.read_text(encoding="utf-8")
                    html = html.replace('data-game href="../index.html"', 'data-game href="../Harbour-Dispatch-Split-Shift.html"')
                    html = html.replace('id="full-map" href="../../index.html?', 'id="full-map" href="../../Harbour-Dispatch-Split-Shift.html?')
                    bundle.writestr(name, html)
                else:
                    bundle.write(file, name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, help="also write a self-contained ZIP")
    args = parser.parse_args()
    build()
    if args.archive:
        archive(args.archive)

"""Local, read-only review page for the POV survey and PLATEAU placements."""

import json
from html import escape

from index import out, read

dst = out / "survey"
matches = read(dst / "matches.json")
alignment = read(dst / "alignment.json")
rows = read(dst / "observations.json")
obs = {(r["t"], b["id"]): b for r in rows for b in r["buildings"]}
folder = out / read(out / "current.json")["directory"]
catalog = {b["id"]: b for b in read(folder / "inventory.json")}
pages = []
for state in ["provisional", "candidate", "unresolved", "excluded"]:
    for key, r in matches.items():
        if r["status"] != state:
            continue
        times = r["times"]
        views = []
        for t in sorted({times[0], times[len(times) // 2], times[-1]}):
            b = obs[t, key]
            x, y, u, v = b["box"]
            src = "../../pov-agent/" + alignment["task"] + f"/frames/{t}.jpg"
            views.append(
                f'<figure><img loading="lazy" src="{escape(src)}"><i style="left:{x / 10}%;top:{y / 10}%;width:{(u - x) / 10}%;height:{(v - y) / 10}%"></i><span>{t} s</span></figure>'
            )
        cards = []
        for target in r["candidates"]:
            b = catalog[target["plateau"]]
            images = "".join(
                f'<img loading="lazy" src="../{escape(folder.name)}/{escape(f["image"])}">'
                for f in b["faces"][:4]
            )
            cards.append(
                f"<article><strong>{target['score']:.3f}　{escape(str(b['usage'] or '用途未知'))}　高 {target['height']:.1f} m</strong><p>{target['lat']}°, {target['lon']}°　支持视角 {target['support']}</p><code>{escape(b['id'])}</code><div>{images or '仅几何数据'}</div></article>"
            )
        pages.append(
            [
                key,
                state,
                escape(obs[times[0], key]["look"]),
                "".join(views),
                "".join(cards),
                r.get("reason", ""),
            ]
        )
template = """<!doctype html><html lang="zh"><meta charset="utf-8"><title>OpenDGo · 建筑匹配复核</title>
<style>body{background:#edf2f6;color:#163455;margin:3vw;font:16px system-ui}header,section,main{display:flex;gap:12px;flex-wrap:wrap}h1{font-size:22px}select,button{padding:9px 15px;background:#fff;border:1px solid #ccd7e0;border-radius:8px;color:inherit}figure{position:relative;flex:1;min-width:310px;margin:0}figure img{width:100%;display:block}i{position:absolute;outline:3px solid #ffb82e}span{position:absolute;top:0;left:0;background:#153252;color:white;padding:5px}article{background:white;padding:16px;flex:1;min-width:300px;border-radius:12px;overflow-wrap:anywhere}article img{width:24%;height:120px;object-fit:contain}article div{margin-top:14px}p{font-size:14px;color:#476583}code{font-size:12px}</style>
<h1>OpenDGo　建筑匹配复核</h1>
<p>黄框为视频观测。下方按几何匹配分排序，分数不代表概率。立面来自候选建筑，可能不是朝向镜头的一面。用左右键切换。</p>
<header><select id="filter"><option value="provisional">多视角暂配</option><option value="candidate">候选</option><option value="unresolved">待定位</option><option value="excluded">排除</option></select><select id="pick"></select><button id="prev">上一条</button><button id="next">下一条</button></header>
<h3></h3><section></section><p id="info"></p><main></main>
<script>
const rows=DATA, el=s=>document.querySelector(s), pick=el('#pick'),filter=el('#filter')
let list
function render(){let a=list[pick.selectedIndex]; el('section').innerHTML=a?.[3]||''; el('main').innerHTML=a?.[4]||'';el('h3').innerHTML=a?.[2]||'';el('#info').textContent=a?.[5]||''}
function load(){list=rows.filter(x=>x[1]===filter.value);pick.replaceChildren(...list.map((a,i)=>new Option((i+1)+' / '+list.length+'　'+a[0],a[0])));render()}
function go(n){if(list.length)pick.selectedIndex=(pick.selectedIndex+n+list.length)%list.length;render()}
filter.onchange=load;pick.onchange=render;el('#prev').onclick=()=>go(-1);el('#next').onclick=()=>go(1);document.onkeydown=e=>{if(e.key==='ArrowRight')go(1);if(e.key==='ArrowLeft')go(-1)};load()
</script></html>"""
(dst / "review.html").write_text(
    template.replace(
        "DATA", json.dumps(pages, ensure_ascii=False).replace("</", "<\\/")
    )
)

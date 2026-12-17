from cluster import board
from geometry import *
import urllib.request, base64, re

model = read(sdk / "facades/sam.json")["model"]
url = "http://127.0.0.1:11434/v1/chat/completions"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


client = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
prompt = """These are up to four aerial photo textures projected onto exterior vertical walls of ONE building, left-to-right then top-to-bottom. Gray padding is empty. Reject aerial roads, roofs, smears, occluding objects and unreadable walls as unknown. Do not guess. Return a single JSON object only, no markdown. Use type apartment|office|house|shop|industrial|station|unknown, material concrete|tile|metal|glass|paint|unknown, layout per panel grid|ribbon|balcony|blank|unknown. Rare only if recognizable landmark architecture. Count clearly visible rows and columns on FIRST panel only, zero if uncertain. Example format: {"type":"unknown","material":"unknown","layouts":["unknown","unknown","unknown","unknown"],"rows":0,"cols":0,"rare":false,"note":"brief visual evidence in Chinese"}"""


def parse(s):
    if not isinstance(s, str):
        raise ValueError("empty response")
    s = s.split("</think>")[-1]
    d = json.JSONDecoder().raw_decode(s[s.index("{") :])[0]

    def choice(v, options):
        return v if v in options.split() else "unknown"

    layouts = d.get("layouts")
    if not isinstance(layouts, list) or not layouts:
        raise ValueError("missing layouts")

    def count(k):
        n = d.get(k)
        return int(n) if type(n) is int and 0 < n <= 90 else 0

    return dict(
        type=choice(d.get("type"), "apartment office house shop industrial station"),
        material=choice(d.get("material"), "concrete tile metal glass paint"),
        layouts=[
            choice(v, "grid ribbon balcony blank") for v in (layouts + [None] * 4)[:4]
        ],
        rows=count("rows"),
        cols=count("cols"),
        rare=d.get("rare") is True,
        note=str(d.get("note", ""))[:120],
    )


def review(r, compute=False):
    jpg = cv2.imencode(".jpg", board(r), [cv2.IMWRITE_JPEG_QUALITY, 94])[1].tobytes()
    path = work / "qwen" / (digest(jpg + (model + prompt).encode()) + ".json")
    if path.exists():
        return read(path)
    if not compute:
        return
    msg = [
        dict(
            type="image_url",
            image_url=dict(
                url="data:image/jpeg;base64," + base64.b64encode(jpg).decode()
            ),
        ),
        dict(type="text", text=prompt),
    ]
    req = dict(
        model=model,
        messages=[dict(role="user", content=msg)],
        temperature=0,
        max_tokens=280,
        chat_template_kwargs={"enable_thinking": False},
    )
    with client.open(
        urllib.request.Request(
            url, json.dumps(req).encode(), {"Content-Type": "application/json"}
        ),
        timeout=100,
    ) as res:
        s = json.load(res)["choices"][0]["message"]["content"]
    obj = parse(s)
    write(path, obj)
    return obj

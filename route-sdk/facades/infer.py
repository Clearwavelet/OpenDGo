from geo import *
import urllib.request, hashlib, base64, time

cache = root / "work/facade-cache"
cache.mkdir(exist_ok=True)
prompt = """Two panels of one railway scene. Left: perspective context. Right: depth-isolated wall in frontal projection, dark gray holes mean NO evidence. Classify the right layer using context. Ignore foreground wires. Distinguish repetitive freestanding barriers from a building behind them. Mark special only for a visually distinctive architectural element requiring custom modeling such as colored fire stairs, unusual arches, unique tower or complex signage. Never name a building. Count only clearly visible window openings in the selected layer. Return one JSON object only. Use one choice per field:
{"type":"building|barrier|vegetation|bridge|unknown","feature":"arched|ribbon|stairs|small|panels|blank|balcony|unknown","material":"paint|tile|concrete|metal|glass|unknown","openings":0,"special":false,"reason":"brief visible feature in Chinese"}"""


def classify(r):
    k = r["key"]
    im = cv2.imread(str(ev / f"{k}.jpg"))
    a = cv2.imread(str(ev / f"{k}.png"), -1)
    a[a[:, :, 3] == 0, :3] = 38

    def resize(x):
        return cv2.resize(
            x,
            (min(480, round(336 * x.shape[1] / x.shape[0])), 336),
            interpolation=cv2.INTER_AREA,
        )

    b = cv2.imencode(
        ".jpg",
        np.hstack([resize(im), np.zeros((336, 8, 3), "uint8"), resize(a[:, :, :3])]),
    )[1].tobytes()
    return query(k,b,prompt)

def query(k,b,prompt):
    model = cfg["model"]
    file = cache / (hashlib.sha256(b + (prompt + model).encode()).hexdigest() + ".json")
    if not file.exists():
        if os.getenv("CACHE_ONLY", "1") != "0":
            raise RuntimeError("cache miss " + k)
        assert cfg["endpoint"].startswith("http://127.0.0.1:")
        msg = [
            dict(
                type="image_url",
                image_url={
                    "url": "data:image/jpeg;base64," + base64.b64encode(b).decode()
                },
            ),
            dict(type="text", text=prompt),
        ]
        req = dict(
            model=model,
            temperature=0,
            max_tokens=210,
            chat_template_kwargs={"enable_thinking": False},
            messages=[dict(role="user", content=msg)],
        )
        t = time.time()
        with urllib.request.urlopen(
            urllib.request.Request(
                cfg["endpoint"],
                json.dumps(req).encode(),
                {"Content-Type": "application/json"},
            ),
            timeout=120,
        ) as res:
            ans = json.load(res)
        reply = ans["choices"][0]["message"]["content"]
        try:
            obj = json.loads(reply[reply.index("{") : reply.rindex("}") + 1])
        except ValueError:
            obj = dict(type="unknown", reason="invalid JSON")
        save(
            file,
            dict(
                result=obj,
                tokens=ans["usage"]["total_tokens"],
                seconds=round(time.time() - t, 2),
            ),
        )
    return read(file)


if __name__=='__main__':
    rows = []
    for row in read(site / "layers.json"):
        if row["coverage"] < 0.115:
            continue
        res = classify(row)
        rows.append({**row, **res})
        print(row["key"], res["result"], flush=True)
        save(site / "predictions.json", rows)

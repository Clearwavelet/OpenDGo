"""Run with OPENDGO_PROJECT set to a baked route containing streetDetails.survey."""

import unittest

import cv2
import numpy as np
from index import out, package, read
from street_bake import align


class SequenceTests(unittest.TestCase):
    def test_skip_and_order(self):
        # Taking the strongest isolated edge would force a crossing.
        scores = np.array([[4, 6, -1], [-1, 4, -1], [-1, -1, -1]])
        self.assertEqual(align(scores), (8, [(0, 0), (1, 1)]))
        self.assertEqual(align(np.zeros((3, 0))), (0, []))
        self.assertEqual(align(-np.ones((2, 3))), (0, []))

    def test_garden_clearance(self):
        route = read(package / "corridor.json")
        stations = read(package / "route.json")["stations"]
        if not route.get("land"):
            self.skipTest("No semantic ground")
        for m, x, kind in route["land"]:
            if kind not in {
                "tuft",
                "verge",
                "sapling",
                "hedge",
                "fence",
                "shrub",
                "driveway",
            }:
                continue
            with self.subTest(m=m, x=x, kind=kind):
                self.assertGreaterEqual(abs(x), 3.5)
                for span in ("bridge", "tunnel", "elevated", "street_running"):
                    for a, b in route["spans"].get(span, []):
                        self.assertFalse(a <= m <= b)
                for a, b in route["spans"].get("coast", []):
                    if a <= m <= b:
                        self.assertGreater(x, 0)
                for c in route["crossings"]:
                    self.assertGreaterEqual(abs(c - m), 5.99)
                for a, b, side, _ in route["branches"]:
                    if a <= m <= b:
                        self.assertGreaterEqual(abs(x - side), 4.39)
                for stop in stations:
                    if stop["code"] not in route["platforms"]:
                        continue
                    side, length, width, _ = route["platforms"][stop["code"]]
                    if stop["m"] - length <= m <= stop["m"] and side * x > 0:
                        self.assertGreaterEqual(abs(x), width + 4)

    def test_ground_layers(self):
        route = read(package / "corridor.json")
        if not route.get("groundDetail"):
            self.skipTest("No detail maps")
        assets = package / "nature"
        for name in ("asphalt", "sward", "chips"):
            img = cv2.imread(str(assets / (name + ".png")))
            self.assertEqual(img.shape, (512, 512, 3))
            self.assertTrue(np.all(img.std(axis=(0, 1)) > 3))
        for tile in assets.glob("land-*.webp"):
            mask = cv2.imread(
                str(
                    assets / tile.name.replace("land-", "mix-").replace(".webp", ".png")
                )
            )
            self.assertEqual(
                cv2.imread(str(tile)).shape[:2], tuple(2 * d for d in mask.shape[:2])
            )
            self.assertTrue(np.isin(mask.sum(axis=2), [0, 255]).all())

    def test_windows(self):
        from window_styles import assign_windows

        route = read(package / "corridor.json")
        if "windows" in route:
            self.assertEqual(len(route["windows"]), 2 * len(route["homes"]))
            self.assertRegex(route["windows"], r"^(?:[pblvswPBLVSW][-dfrc])+$")
        ids = ["A", "B"]
        buildings = [{"id": k, "usage": "住宅"} for k in ids]
        bindings = {
            "A": {"observations": [{"appearance": {"windows": "白框阳台推拉窗"}}]}
        }
        frame = {"camera_m_est": 18, "buildings": [{"id": "X", "windows": "小窗"}]}

        def style(count):
            return assign_windows(
                ids,
                [(17, 6), (20, 7)],
                buildings,
                bindings,
                [frame] * count,
                float,
                {0: ["wide", "house"]},
            )

        result = style(1)
        self.assertEqual(result[:2], "Bf")
        self.assertTrue(result[2].islower())
        self.assertEqual(result, style(20))

    def test_street(self):
        plan = read(package / "corridor.json")
        details = plan["streetDetails"]
        pairs = read(out / "survey/street-sequence.json")
        bound = read(out / "survey/bindings.json")
        self.assertEqual(len(pairs), len({r["plateau"] for r in pairs}))
        for side in (-1, 1):
            run = [r for r in pairs if r["side"] == side]
            self.assertTrue(np.all(np.diff([r["m"] for r in run]) >= 0))
            self.assertTrue(np.all(np.diff([r["seconds"][-1] for r in run]) >= 0))
        for r in pairs:
            self.assertNotIn(r["plateau"], bound)
            if r["styleOnly"]:
                self.assertIn(str(r["home"]), details["profiles"])
                self.assertFalse(plan["homes"][r["home"]][4])
        for a, b, image, plants in details["surfaces"]:
            tex = cv2.imread(str(package / "nature" / image))
            self.assertEqual(tex.shape[:2], (2 * (2 * int(np.ceil(b - a)) + 1), 418))
            for m, x, r in plants:
                self.assertTrue(a - 0.05 <= m <= b + 0.05 and abs(x) >= 8 and r > 0)


if __name__ == "__main__":
    unittest.main()

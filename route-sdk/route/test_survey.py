"""Run with route-sdk/.venv/bin/python route-sdk/route/test_survey.py on a packed review route."""

import unittest
from unittest.mock import patch
import numpy as np
import survey
from compare import root, settings, cfg, route, metres, distance


class ReviewTests(unittest.TestCase):
    def test_timeline(self):
        self.assertTrue(np.all(np.diff(metres) <= 0))
        for t, m in cfg["anchors"]:
            self.assertAlmostEqual(distance(t), m, places=2)
        self.assertEqual(min(metres), 0)
        self.assertAlmostEqual(route["stations"][-1]["m"], metres[0], delta=1)
        if "legacy" in cfg:
            tail = settings(root / cfg["legacy"]["file"])
            self.assertEqual(metres[-len(tail) :], tail)
        for t in cfg["checkpoints"]:
            self.assertGreaterEqual(distance(t), 0)

    def test_no_lateral_jumps(self):
        points = np.array(settings(root / "work/buildings/review.json"))
        self.assertTrue(np.isfinite(points).all())
        self.assertLess(np.linalg.norm(np.diff(points, axis=0), axis=1).max(), 1.5)

    def test_missing_intervals(self):
        # Empty catalogue, one textured or geometry-only cell, and a tunnel.
        mock = {
            "stations": [{"m": m} for m in (0, 800, 2400)],
            "lighting": {"tunnels": [[1100, 1300]]},
        }
        with patch.multiple(
            survey,
            cfg={},
            pov={"fps": 1, "start": 0},
            route=mock,
            metres=list(range(2400, -1, -10)),
        ):
            _, samples, source = survey.plan(
                [dict(station=1499, distance=25, faces=[])]
            )
            self.assertEqual(source(1400), "plateau")
            self.assertEqual(source(1150), "tunnel")
            self.assertTrue(all(source(r["m"]) == "pov" for r in samples))
            self.assertEqual([r["frame"] for r in samples[:4]], [0, 10, 20, 30])
            short = [r["frame"] for r in samples if r["m"] <= 800]
            self.assertEqual(short[:4], [160, 165, 170, 175])


if __name__ == "__main__":
    unittest.main()

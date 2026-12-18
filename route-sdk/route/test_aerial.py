"""Colour regression fixtures, in OpenCV BGR order."""

import unittest

import numpy as np
from aerial_color import cover


class CoverTest(unittest.TestCase):
    def setUp(self):
        self.photo = np.full((96, 96, 3), 135, np.uint8)
        self.roof, self.road, self.water, self.rail = np.zeros((4, 96, 96), bool)

    def labels(self):
        return cover(self.photo, self.roof, self.road, self.water, self.rail)

    def test_green_and_exclusions(self):
        self.photo[:40] = [65, 180, 80]
        self.photo[40:70] = [55, 94, 63]
        for i, mask in enumerate((self.roof, self.road, self.rail)):
            mask[:, 10 * i : 10 * i + 4] = True
        veg, trees, _ = self.labels()
        self.assertTrue(veg[15, 55] and not trees[15, 55])
        self.assertTrue(trees[50, 55])
        self.assertFalse(veg[self.road | self.roof | self.rail].any())
        self.assertFalse(veg[80:].any())

    def test_river_and_blue_roofs(self):
        self.water[:, :12] = True
        self.photo[:, 12:21] = [152, 127, 81]
        self.photo[10:18, 40:48] = [190, 125, 60]
        self.roof[35:, 35:] = True
        self.photo[self.roof] = [190, 125, 60]
        _, _, water = self.labels()
        self.assertTrue(water[:, :18].all())
        self.assertFalse(water[:, 30:].any())

    def test_shadow_and_open_water(self):
        self.photo[:45] = [91, 82, 76]
        self.photo[50:] = [160, 136, 78]
        _, _, water = self.labels()
        self.assertFalse(water[:45].any())
        self.assertTrue(water[55:].all())


if __name__ == "__main__":
    unittest.main()

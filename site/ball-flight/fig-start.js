/* The table behind Figure 1: the start line for 4 degrees of face or path, left and right, for the driver and the 6-iron. */
import { startDirection } from "./article-data.js";
import { fillTable, sgn } from "./article-svg.js";

export function startTable(fold, model) {
  fillTable(fold,
    ["Club", "Change", "Ball starts", "Off line at 200 yards"],
    startDirection(model).flatMap((c) => c.rows.map((r) => [c.label, `${r.input === "face" ? "Face" : "Path"} ${sgn(r.value, 0)}°`, `${sgn(r.deg, 2)}°`, `${sgn(r.yd200, 1)} yd`])),
    "Right is plus and left is minus. Face rows hold the path at zero and path rows hold the face at zero. All estimates.");
}

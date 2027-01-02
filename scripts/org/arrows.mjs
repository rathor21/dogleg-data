// Nine Greens prints "Arrows run downhill" under its green map. PRs 210 and 211 shipped the map with no arrows on
// short laptop screens, and nothing on the page said so. This counts the arrows in the pixels.
//
// An arrow is a group of touching dark pixels. Its ink lets some of the green through, so it stays lighter than the
// ball's ring, the flag and the dashed line. The map shows the putt from close by since January 2027, so an arrow on a
// steep slope has up to 400 pixels. On 112 greens of 28 days at 1024 x 768 the count is 18 to 46. On the pages that failed the count was 0.
//
// countArrows runs inside the page, so it uses nothing from this file's scope. Take the picture at one device pixel
// per CSS pixel. It gives null when no map shows, as after a round.

export const FEWEST_ARROWS = 3;

export function countArrows() {
  const DARK = 120, LINE = 60, SIZE = [10, 400]; // brightness 0 to 255; pixels in one arrow
  const map = document.getElementById("green-map");
  if (!map?.clientWidth || !map.checkVisibility()) return null;
  const { width: W, height: H } = map, rgba = map.getContext("2d").getImageData(0, 0, W, H).data;
  const light = Array.from({ length: W * H }, (_, i) => 0.299 * rgba[4 * i] + 0.587 * rgba[4 * i + 1] + 0.114 * rgba[4 * i + 2]);
  const seen = new Uint8Array(W * H);
  let arrows = 0;
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || light[start] >= DARK) continue;
    const group = [start];
    seen[start] = 1;
    for (const i of group) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = (i % W) + dx, y = Math.floor(i / W) + dy, j = y * W + x;
      if (x < 0 || y < 0 || x >= W || y >= H || seen[j] || light[j] >= DARK) continue;
      seen[j] = 1;
      group.push(j);
    }
    if (group.length >= SIZE[0] && group.length <= SIZE[1] && group.every((i) => light[i] >= LINE)) arrows++;
  }
  return arrows;
}

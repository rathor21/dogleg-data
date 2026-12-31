// What one frame of the 3D green may cost. front.js turns 3D off for the visit when a view goes over, and ?fps=1 prints the counts beside these.
export const BUDGET = {
  draws: 12, // draw calls in a frame
  triangles: 90000, // in a frame
  textureBytes: 8 * 1024 * 1024, // with their smaller copies
  bufferBytes: 2 * 1024 * 1024,
  moduleBytes: 90 * 1024, // the files in this folder, before the server packs them
  loadMs: 4000, // from the import to a warm view. Slower than this and the putt on screen stays 2D
  sliceMs: 50, // one step of the work before the view is warm
};

/** The names of the limits a view is over. Empty when it is within all of them. */
export const over = (counts) => Object.keys(BUDGET).filter((k) => counts[k] > BUDGET[k]);

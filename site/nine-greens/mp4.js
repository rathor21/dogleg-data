// Puts the frames of a video encoder in an MP4 file: H.264, one track, no sound, the index ahead of the pictures so a message app can start
// at once. No page access. Boxes are as ISO/IEC 14496-12 and 14496-15 lay them out.

const u8 = (...v) => Uint8Array.from(v);
const u16 = (...v) => u8(...v.flatMap((n) => [n >> 8 & 255, n & 255]));
const u32 = (...v) => u8(...v.flatMap((n) => [n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255]));
const ascii = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const zeros = (n) => new Uint8Array(n);

function join(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
const box = (name, ...parts) => {
  const body = join(parts);
  return join([u32(body.length + 8), ascii(name), body]);
};
/** A box with a version, which is always 0 here, and flags. */
const full = (name, flags, ...parts) => box(name, u32(flags), ...parts);

const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
const NO_LANGUAGE = 0x55c4; // the language: undetermined

/** What the color numbers of the encoder mean, by ISO/IEC 23091-2. Null when it names none we know. */
function colors(space) {
  const primaries = { bt709: 1, bt470bg: 5, smpte170m: 6 }[space?.primaries], transfer = { bt709: 1, smpte170m: 6, "iec61966-2-1": 13 }[space?.transfer];
  const matrix = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 }[space?.matrix];
  return [primaries, transfer, matrix].includes(undefined) ? null : box("colr", ascii("nclx"), u16(primaries, transfer, matrix), u8(space.fullRange ? 128 : 0));
}

/**
 * The file. `frames`: { data, key }, in the order they are shown, each `1 / fps` seconds long. `avcC`: the decoder's settings, as the encoder
 * gave them in `description`. `colorSpace`: the encoder's own, or null.
 */
export function mp4({ frames, avcC, width, height, fps, colorSpace = null }) {
  const n = frames.length, tick = 1000, long = n * tick, scale = fps * tick, color = colors(colorSpace);
  const keys = frames.flatMap((f, k) => (f.key ? [k + 1] : []));
  const entry = box("avc1", zeros(6), u16(1), zeros(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), zeros(32), u16(24, 0xffff), box("avcC", new Uint8Array(avcC)), ...(color ? [color] : []));
  const index = (at) => box("moov",
    full("mvhd", 0, u32(0, 0, scale, long, 0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(2)),
    box("trak",
      full("tkhd", 3, u32(0, 0, 1, 0, long), zeros(16), MATRIX, u32(width * 0x10000, height * 0x10000)),
      box("mdia",
        full("mdhd", 0, u32(0, 0, scale, long), u16(NO_LANGUAGE, 0)),
        full("hdlr", 0, zeros(4), ascii("vide"), zeros(12), ascii("Video\0")),
        box("minf",
          full("vmhd", 1, zeros(8)),
          box("dinf", full("dref", 0, u32(1), full("url ", 1))),
          box("stbl",
            full("stsd", 0, u32(1), entry),
            full("stts", 0, u32(1, n, tick)),
            full("stss", 0, u32(keys.length, ...keys)),
            full("stsc", 0, u32(1, 1, n, 1)),
            full("stsz", 0, u32(0, n, ...frames.map((f) => f.data.length))),
            full("stco", 0, u32(1, at)))))));
  const type = box("ftyp", ascii("isom"), u32(512), ascii("isomiso2avc1mp41")), head = type.length + index(0).length + 8;
  return join([type, index(head), box("mdat", ...frames.map((f) => f.data))]);
}

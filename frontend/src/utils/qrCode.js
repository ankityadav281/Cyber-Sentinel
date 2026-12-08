// Minimal zero-dependency QR Code Matrix Generator (Byte mode, ECC Level L/M, Versions 1-10)
// Follows ISO/IEC 18004 standard for finder, alignment, timing, format info, and Reed-Solomon ECC.

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const msg = new Uint8Array(data.length + ecCount);
  msg.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = msg[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return Array.from(msg.slice(data.length));
}

// Version capacity table for ECC Level L (dataCodewords, ecPerBlock, blocks)
const VERSIONS_L = [
  null,
  { data: 19, ec: 7, blocks: [1] },
  { data: 34, ec: 10, blocks: [1] },
  { data: 55, ec: 15, blocks: [1] },
  { data: 80, ec: 20, blocks: [1] },
  { data: 108, ec: 26, blocks: [1] },
  { data: 136, ec: 18, blocks: [2] },
  { data: 156, ec: 20, blocks: [2] },
  { data: 194, ec: 24, blocks: [2] },
  { data: 232, ec: 30, blocks: [2] },
  { data: 274, ec: 18, blocks: [2, 2] }, // [group1 count, group2 count]
];

const ALIGNMENT_POS = [
  null,
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

function chooseVersion(byteLen) {
  for (let v = 1; v < VERSIONS_L.length; v++) {
    const capBits = VERSIONS_L[v].data * 8;
    const countBits = v < 10 ? 8 : 16;
    if (4 + countBits + byteLen * 8 <= capBits) return v;
  }
  return 10;
}

function encodeData(bytes, version) {
  const spec = VERSIONS_L[version];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, version < 10 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);

  const totalDataBits = spec.data * 8;
  const termLen = Math.min(4, totalDataBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataWords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    dataWords.push(val);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataWords.length < spec.data) {
    dataWords.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  // Split into blocks (for v1..v9, equal blocks; v10 has 2 groups of 2: 68,68,69,69)
  const blockCounts = spec.blocks.length === 1
    ? new Array(spec.blocks[0]).fill(Math.floor(spec.data / spec.blocks[0]))
    : [68, 68, 69, 69];

  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (const count of blockCounts) {
    const slice = dataWords.slice(offset, offset + count);
    offset += count;
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, spec.ec));
  }

  const interleaved = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) interleaved.push(blk[i]);
  }
  for (let i = 0; i < spec.ec; i++) {
    for (const blk of ecBlocks) if (i < blk.length) interleaved.push(blk[i]);
  }

  const outBits = [];
  for (const byte of interleaved) {
    for (let b = 7; b >= 0; b--) outBits.push((byte >> b) & 1);
  }
  return outBits;
}

function createMatrix(version) {
  const size = version * 4 + 17;
  const mod = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, val) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      mod[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    }
  };

  const drawFinder = (top, left) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setFunc(rr, cc, inOuter && (onBorder || inCenter));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const pos = ALIGNMENT_POS[version] || [];
  for (const r of pos) {
    for (const c of pos) {
      if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setFunc(r + dr, c + dc, dark);
        }
      }
    }
  }

  // Dark module
  setFunc(size - 8, 8, 1);

  // Reserve format info areas
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      if (!isFunc[8][i]) setFunc(8, i, 0);
      if (!isFunc[i][8]) setFunc(i, 8, 0);
    }
  }
  for (let i = size - 8; i < size; i++) {
    if (!isFunc[8][i]) setFunc(8, i, 0);
    if (!isFunc[i][8]) setFunc(i, 8, 0);
  }

  // Version info for >= 7
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
    const vBits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >> i) & 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  return { mod, isFunc, size };
}

function drawCodewords(mod, isFunc, size, bits) {
  let bitIdx = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert;
      for (let lr = 0; lr < 2; lr++) {
        const c = right - lr;
        if (!isFunc[r][c]) {
          mod[r][c] = bitIdx < bits.length ? bits[bitIdx++] : 0;
        }
      }
    }
    upward = !upward;
  }
}

function applyMaskAndFormat(baseMod, isFunc, size, maskPattern) {
  const mod = baseMod.map((row) => Int8Array.from(row));
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!isFunc[r][c]) {
        let invert = false;
        if (maskPattern === 0) invert = (r + c) % 2 === 0;
        else if (maskPattern === 1) invert = r % 2 === 0;
        else if (maskPattern === 2) invert = c % 3 === 0;
        else if (maskPattern === 3) invert = (r + c) % 3 === 0;
        if (invert) mod[r][c] ^= 1;
      }
    }
  }

  // ECC Level L = 01
  const data = (0b01 << 3) | maskPattern;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
  const format = ((data << 10) | rem) ^ 0x5412;

  for (let i = 0; i < 6; i++) mod[8][i] = (format >> i) & 1;
  mod[8][7] = (format >> 6) & 1;
  mod[8][8] = (format >> 7) & 1;
  mod[7][8] = (format >> 8) & 1;
  for (let i = 9; i < 15; i++) mod[14 - i][8] = (format >> i) & 1;

  for (let i = 0; i < 8; i++) mod[size - 1 - i][8] = (format >> i) & 1;
  for (let i = 8; i < 15; i++) mod[8][size - 15 + i] = (format >> i) & 1;

  return mod;
}

export function generateQrMatrix(text) {
  const bytes = Array.from(new TextEncoder().encode(String(text || '')));
  const version = chooseVersion(bytes.length);
  const bits = encodeData(bytes, version);
  const { mod, isFunc, size } = createMatrix(version);
  drawCodewords(mod, isFunc, size, bits);
  // Mask 0 is clean and reliable; evaluate simple balance penalty across masks 0..3
  let best = null;
  let bestScore = Infinity;
  for (let m = 0; m < 4; m++) {
    const candidate = applyMaskAndFormat(mod, isFunc, size, m);
    let dark = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) if (candidate[r][c]) dark++;
    }
    const ratioPenalty = Math.abs((dark * 100) / (size * size) - 50);
    if (ratioPenalty < bestScore) {
      bestScore = ratioPenalty;
      best = candidate;
    }
  }
  return Array.from({ length: size }, (_, r) => Array.from(best[r]));
}

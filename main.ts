import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACES = 'URFDLB';
const fIdx = (face: string, n: number) => 9 * FACES.indexOf(face) + n - 1;

const CORNER_FACELET = [
  [fIdx('U', 9), fIdx('R', 1), fIdx('F', 3)],
  [fIdx('U', 7), fIdx('F', 1), fIdx('L', 3)],
  [fIdx('U', 1), fIdx('L', 1), fIdx('B', 3)],
  [fIdx('U', 3), fIdx('B', 1), fIdx('R', 3)],
  [fIdx('D', 3), fIdx('F', 9), fIdx('R', 7)],
  [fIdx('D', 1), fIdx('L', 9), fIdx('F', 7)],
  [fIdx('D', 7), fIdx('B', 9), fIdx('L', 7)],
  [fIdx('D', 9), fIdx('R', 9), fIdx('B', 7)],
];

const EDGE_FACELET = [
  [fIdx('U', 6), fIdx('R', 2)],
  [fIdx('U', 8), fIdx('F', 2)],
  [fIdx('U', 4), fIdx('L', 2)],
  [fIdx('U', 2), fIdx('B', 2)],
  [fIdx('D', 6), fIdx('R', 8)],
  [fIdx('D', 2), fIdx('F', 8)],
  [fIdx('D', 4), fIdx('L', 8)],
  [fIdx('D', 8), fIdx('B', 8)],
  [fIdx('F', 6), fIdx('R', 4)],
  [fIdx('F', 4), fIdx('L', 6)],
  [fIdx('B', 6), fIdx('L', 4)],
  [fIdx('B', 4), fIdx('R', 6)],
];

const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

const BASIC_MOVES = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

interface Cubie {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];
}

function makeIdentity(): Cubie {
  return {
    cp: [0, 1, 2, 3, 4, 5, 6, 7],
    co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}

function mulCorners(c: Cubie, m: Cubie) {
  const cp = new Array<number>(8);
  const co = new Array<number>(8);
  for (let to = 0; to < 8; to++) {
    const from = m.cp[to];
    cp[to] = c.cp[from];
    co[to] = (c.co[from] + m.co[to]) % 3;
  }
  c.cp = cp;
  c.co = co;
}

function mulEdges(c: Cubie, m: Cubie) {
  const ep = new Array<number>(12);
  const eo = new Array<number>(12);
  for (let to = 0; to < 12; to++) {
    const from = m.ep[to];
    ep[to] = c.ep[from];
    eo[to] = (c.eo[from] + m.eo[to]) % 2;
  }
  c.ep = ep;
  c.eo = eo;
}

function invertCubie(c: Cubie): Cubie {
  const inv = makeIdentity();
  for (let i = 0; i < 8; i++) {
    inv.cp[c.cp[i]] = i;
    inv.co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[c.ep[i]] = i;
    inv.eo[c.ep[i]] = c.eo[i];
  }
  return inv;
}

function fromFacelets(s: string): Cubie {
  const c = makeIdentity();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
    const j = CORNER_COLOR.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2);
    c.cp[i] = j;
    c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) {
      j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a);
      o = 1;
    }
    c.ep[i] = j;
    c.eo[i] = o;
  }
  return c;
}

// 3D rotation conjugation: cycle +y -> +x -> +z -> +y (U->R->F->U, D->L->B->D)
function buildRotationTable(): { rot1Perm: Int32Array; rot1Color: Record<string, string>; rot1InvFace: number[]; rot2Perm: Int32Array; rot2Color: Record<string, string>; rot2InvFace: number[] } {
  const coords = new Array<[number, number, number]>(54);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      coords[0 + r * 3 + c] = [c - 1, 2, r - 1];       // U
      coords[9 + r * 3 + c] = [2, 1 - r, 1 - c];      // R
      coords[18 + r * 3 + c] = [c - 1, 1 - r, 2];     // F
      coords[27 + r * 3 + c] = [c - 1, -2, 1 - r];    // D
      coords[36 + r * 3 + c] = [-2, 1 - r, c - 1];    // L
      coords[45 + r * 3 + c] = [1 - c, 1 - r, -2];    // B
    }
  }
  const byCoord = new Map<string, number>();
  for (let i = 0; i < 54; i++) byCoord.set(coords[i].join(','), i);

  // R1(x, y, z) = (y, z, x) maps old U(0,2,0) -> (2,0,0)=R, R(2,0,0) -> (0,0,2)=F, F(0,0,2) -> (0,2,0)=U
  const rot1Perm = new Int32Array(54);
  const rot2Perm = new Int32Array(54);
  for (let oldIdx = 0; oldIdx < 54; oldIdx++) {
    const [x, y, z] = coords[oldIdx];
    const newIdx1 = byCoord.get(`${y},${z},${x}`)!;
    rot1Perm[newIdx1] = oldIdx;
    const newIdx2 = byCoord.get(`${z},${x},${y}`)!;
    rot2Perm[newIdx2] = oldIdx;
  }
  const rot1Color: Record<string, string> = { U: 'R', R: 'F', F: 'U', D: 'L', L: 'B', B: 'D' };
  const rot2Color: Record<string, string> = { U: 'F', F: 'R', R: 'U', D: 'B', B: 'L', L: 'D' };
  // Face map from rotated frame back to original frame:
  // Under R1: new U was old F (2), new R was old U (0), new F was old R (1), new D was old B (5), new L was old D (3), new B was old L (4)
  const rot1InvFace = [2, 0, 1, 5, 3, 4];
  // Under R2: new U was old R (1), new R was old F (2), new F was old U (0), new D was old L (4), new L was old B (5), new B was old D (3)
  const rot2InvFace = [1, 2, 0, 4, 5, 3];
  return { rot1Perm, rot1Color, rot1InvFace, rot2Perm, rot2Color, rot2InvFace };
}

const ROT = buildRotationTable();

function conjugateFacelets(s: string, perm: Int32Array, cmap: Record<string, string>): string {
  let out = '';
  for (let i = 0; i < 54; i++) out += cmap[s[perm[i]]];
  return out;
}

const Cnk = (n: number, k: number) => {
  if (n < k) return 0;
  if (k > n / 2) k = n - k;
  let s = 1;
  for (let i = n, j = 1; i !== n - k; i--, j++) {
    s = (s * i) / j;
  }
  return s;
};
const factorial = (n: number) => {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
};
const rotL = (a: number[], l: number, r: number) => {
  const t = a[l];
  for (let i = l; i < r; i++) a[i] = a[i + 1];
  a[r] = t;
};
const rotR = (a: number[], l: number, r: number) => {
  const t = a[r];
  for (let i = r; i > l; i--) a[i] = a[i - 1];
  a[l] = t;
};

function permCoord(corners: boolean, start: number, end: number, fromEnd = false) {
  const maxOur = end - start;
  const maxB = factorial(maxOur + 1);
  const maxAll = corners ? 7 : 11;
  const key = corners ? 'cp' : 'ep';
  const our = new Array<number>(maxOur + 1).fill(0);
  return {
    set(c: Cubie, idx: number) {
      for (let i = 0; i <= maxOur; i++) our[i] = i + start;
      let b = idx % maxB;
      let a = (idx / maxB) | 0;
      const perm = c[key];
      for (let i = 0; i <= maxAll; i++) perm[i] = -1;
      for (let j = 1; j <= maxOur; j++) {
        let k = b % (j + 1);
        b = (b / (j + 1)) | 0;
        while (k-- > 0) rotR(our, 0, j);
      }
      let x = maxOur;
      if (fromEnd) {
        for (let j = 0; j <= maxAll; j++) {
          const ch = Cnk(maxAll - j, x + 1);
          if (a - ch >= 0) {
            perm[j] = our[maxOur - x];
            a -= ch;
            x--;
          }
        }
      } else {
        for (let j = maxAll; j >= 0; j--) {
          const ch = Cnk(j, x + 1);
          if (a - ch >= 0) {
            perm[j] = our[x];
            a -= ch;
            x--;
          }
        }
      }
      return c;
    },
    get(c: Cubie) {
      const perm = c[key];
      for (let i = 0; i <= maxOur; i++) our[i] = -1;
      let a = 0;
      let b = 0;
      let x = 0;
      if (fromEnd) {
        for (let j = maxAll; j >= 0; j--) {
          if (start <= perm[j] && perm[j] <= end) {
            a += Cnk(maxAll - j, x + 1);
            our[maxOur - x] = perm[j];
            x++;
          }
        }
      } else {
        for (let j = 0; j <= maxAll; j++) {
          if (start <= perm[j] && perm[j] <= end) {
            a += Cnk(j, x + 1);
            our[x] = perm[j];
            x++;
          }
        }
      }
      for (let j = maxOur; j >= 0; j--) {
        let k = 0;
        while (our[j] !== start + j) {
          rotL(our, 0, j);
          k++;
        }
        b = (j + 1) * b + k;
      }
      return a * maxB + b;
    },
  };
}

const COORD = {
  twist: {
    set(c: Cubie, v: number) {
      let p = 0;
      for (let i = 6; i >= 0; i--) {
        const o = v % 3;
        v = (v / 3) | 0;
        c.co[i] = o;
        p += o;
      }
      c.co[7] = (3 - (p % 3)) % 3;
      return c;
    },
    get(c: Cubie) {
      let v = 0;
      for (let i = 0; i <= 6; i++) v = 3 * v + c.co[i];
      return v;
    },
  },
  flip: {
    set(c: Cubie, v: number) {
      let p = 0;
      for (let i = 10; i >= 0; i--) {
        const o = v % 2;
        v = (v / 2) | 0;
        c.eo[i] = o;
        p += o;
      }
      c.eo[11] = (2 - (p % 2)) % 2;
      return c;
    },
    get(c: Cubie) {
      let v = 0;
      for (let i = 0; i <= 10; i++) v = 2 * v + c.eo[i];
      return v;
    },
  },
  URFtoDLF: permCoord(true, 0, 5),
  URtoUL: permCoord(false, 0, 2),
  UBtoDF: permCoord(false, 3, 5),
  URtoDF: permCoord(false, 0, 5),
  FRtoBR: permCoord(false, 8, 11, true),
};

function cornerParity(c: Cubie) {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (c.cp[j] > c.cp[i]) s++;
  return s & 1;
}

const N_TWIST = 2187;
const N_FLIP = 2048;
const N_FRtoBR = 11880;
const N_SLICE1 = 495;
const N_SLICE2 = 24;
const N_URFtoDLF = 20160;
const N_URtoDF = 20160;
const N_URtoUL = 1320;
const N_UBtoDF = 1320;

const PARITY_MOVE = [
  [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
  [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
];
const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;

const NEXT1 = Array.from({ length: 7 }, (_, last) => {
  const out: number[] = [];
  for (let face = 0; face < 6; face++) {
    if (last === 6 || (face !== last && face !== last - 3)) {
      for (let p = 0; p < 3; p++) out.push(face * 3 + p);
    }
  }
  return Int8Array.from(out);
});

const NEXT2 = Array.from({ length: 7 }, (_, last) =>
  Int8Array.from(MOVES2.filter((m) => last === 6 || (((m / 3) | 0) !== last && ((m / 3) | 0) !== last - 3))),
);

let T_twist: Int32Array;
let T_flip: Int32Array;
let T_FRtoBR: Int32Array;
let T_URFtoDLF: Int32Array;
let T_URtoDF: Int32Array;
let T_URtoUL: Int32Array;
let T_UBtoDF: Int32Array;
let T_merge: Int32Array;
let T_sliceTwist: Uint8Array;
let T_sliceFlip: Uint8Array;
let T_twistFlip: Uint8Array;
let T_sliceURFtoDLFParity: Uint8Array;
let T_sliceURtoDFParity: Uint8Array;
let T_slice: Int32Array;

function buildMoveTable(corners: boolean, coordName: keyof typeof COORD, size: number) {
  const table = new Int32Array(size * 18);
  const c = makeIdentity();
  const fn = corners ? mulCorners : mulEdges;
  for (let i = 0; i < size; i++) {
    COORD[coordName].set(c, i);
    for (let j = 0; j < 6; j++) {
      for (let k = 0; k < 3; k++) {
        fn(c, BASIC_MOVES[j]);
        table[i * 18 + j * 3 + k] = COORD[coordName].get(c);
      }
      fn(c, BASIC_MOVES[j]);
    }
  }
  return table;
}

function buildPrune(size: number, moves: number[], nextFn: (i: number, m: number) => number) {
  const table = new Uint8Array(size).fill(255);
  table[0] = 0;
  let done = 1;
  for (let d = 0; done < size; d++) {
    for (let i = 0; i < size; i++) {
      if (table[i] !== d) continue;
      for (let k = 0; k < moves.length; k++) {
        const j = nextFn(i, moves[k]);
        if (table[j] === 255) {
          table[j] = d + 1;
          done++;
        }
      }
    }
  }
  return table;
}

function initAllTables() {
  T_twist = buildMoveTable(true, 'twist', N_TWIST);
  T_flip = buildMoveTable(false, 'flip', N_FLIP);
  T_FRtoBR = buildMoveTable(false, 'FRtoBR', N_FRtoBR);
  T_slice = new Int32Array(N_SLICE1 * 18);
  for (let s = 0; s < N_SLICE1; s++) {
    for (let m = 0; m < 18; m++) {
      T_slice[s * 18 + m] = (T_FRtoBR[s * 24 * 18 + m] / 24) | 0;
    }
  }
  T_URFtoDLF = buildMoveTable(true, 'URFtoDLF', N_URFtoDLF);
  T_URtoDF = buildMoveTable(false, 'URtoDF', N_URtoDF);
  T_URtoUL = buildMoveTable(false, 'URtoUL', N_URtoUL);
  T_UBtoDF = buildMoveTable(false, 'UBtoDF', N_UBtoDF);

  T_merge = new Int32Array(336 * 336);
  const a = makeIdentity();
  const b = makeIdentity();
  for (let x = 0; x < 336; x++) {
    for (let y = 0; y < 336; y++) {
      COORD.URtoUL.set(a, x);
      COORD.UBtoDF.set(b, y);
      let ok = true;
      for (let i = 0; i < 8; i++) {
        if (a.ep[i] !== -1) {
          if (b.ep[i] !== -1) {
            ok = false;
            break;
          }
          b.ep[i] = a.ep[i];
        }
      }
      T_merge[x * 336 + y] = ok ? COORD.URtoDF.get(b) : -1;
    }
  }

  const all = Array.from({ length: 18 }, (_, m) => m);
  T_sliceTwist = buildPrune(N_SLICE1 * N_TWIST, all, (i, m) => {
    const sl = i % N_SLICE1;
    const tw = (i / N_SLICE1) | 0;
    return T_twist[tw * 18 + m] * N_SLICE1 + T_slice[sl * 18 + m];
  });
  T_sliceFlip = buildPrune(N_SLICE1 * N_FLIP, all, (i, m) => {
    const sl = i % N_SLICE1;
    const fl = (i / N_SLICE1) | 0;
    return T_flip[fl * 18 + m] * N_SLICE1 + T_slice[sl * 18 + m];
  });
  T_twistFlip = new Int8Array(1);
  T_sliceURFtoDLFParity = buildPrune(N_SLICE2 * N_URFtoDLF * 2, MOVES2, (i, m) => {
    const p = i & 1;
    const s = ((i >> 1) % N_SLICE2);
    const c = ((i >> 1) / N_SLICE2) | 0;
    return ((T_URFtoDLF[c * 18 + m] * N_SLICE2 + T_FRtoBR[s * 18 + m]) << 1) | PARITY_MOVE[p][m];
  });
  T_sliceURtoDFParity = buildPrune(N_SLICE2 * N_URtoDF * 2, MOVES2, (i, m) => {
    const p = i & 1;
    const s = ((i >> 1) % N_SLICE2);
    const c = ((i >> 1) / N_SLICE2) | 0;
    return ((T_URtoDF[c * 18 + m] * N_SLICE2 + T_FRtoBR[s * 18 + m]) << 1) | PARITY_MOVE[p][m];
  });
}

interface ViewState {
  flip0: number;
  twist0: number;
  slice0: number;
  frtobr0: number;
  parity0: number;
  urftodlf0: number;
  urtoul0: number;
  ubtodf0: number;
  inv: boolean;
  faceMap: number[] | null;
}

function makeView(c: Cubie, inv: boolean, faceMap: number[] | null): ViewState {
  const frtobr0 = COORD.FRtoBR.get(c);
  return {
    flip0: COORD.flip.get(c),
    twist0: COORD.twist.get(c),
    slice0: (frtobr0 / 24) | 0,
    frtobr0,
    parity0: cornerParity(c),
    urftodlf0: COORD.URFtoDLF.get(c),
    urtoul0: COORD.URtoUL.get(c),
    ubtodf0: COORD.UBtoDF.get(c),
    inv,
    faceMap,
  };
}

function mapViewSolution(raw: number[], view: ViewState): number[] {
  let seq = raw.slice();
  if (view.inv) {
    seq.reverse();
    for (let i = 0; i < seq.length; i++) {
      const m = seq[i];
      seq[i] = ((m / 3) | 0) * 3 + (2 - (m % 3));
    }
  }
  if (view.faceMap) {
    const fm = view.faceMap;
    for (let i = 0; i < seq.length; i++) {
      const m = seq[i];
      seq[i] = fm[(m / 3) | 0] * 3 + (m % 3);
    }
  }
  return seq;
}

function solveCube(facelets: string, totalNodesBudget: number, targetLen: number): number[] {
  const s0 = facelets;
  const s1 = conjugateFacelets(facelets, ROT.rot1Perm, ROT.rot1Color);
  const s2 = conjugateFacelets(facelets, ROT.rot2Perm, ROT.rot2Color);

  const c0 = fromFacelets(s0);
  const c1 = fromFacelets(s1);
  const c2 = fromFacelets(s2);

  const views: ViewState[] = [
    makeView(c0, false, null),
    makeView(invertCubie(c0), true, null),
    makeView(c1, false, ROT.rot1InvFace),
    makeView(invertCubie(c1), true, ROT.rot1InvFace),
    makeView(c2, false, ROT.rot2InvFace),
    makeView(invertCubie(c2), true, ROT.rot2InvFace),
  ];

  const path = new Int8Array(64);
  let bestMoves: number[] | null = null;
  let bestLen = 25;
  let spent = 0;

  function phase2(
    depth: number,
    togo: number,
    urtodf: number,
    urftodlf: number,
    frtobr: number,
    parity: number,
    last: number,
    stepCap: number,
  ): boolean {
    if (++spent > stepCap) return false;
    const dA = T_sliceURtoDFParity[((N_SLICE2 * urtodf + frtobr) << 1) | parity];
    if (dA > togo) return false;
    const dB = T_sliceURFtoDLFParity[((N_SLICE2 * urftodlf + frtobr) << 1) | parity];
    if (dB > togo) return false;
    if (togo === 0) return true;
    const next = NEXT2[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      if (
        phase2(
          depth + 1,
          togo - 1,
          T_URtoDF[urtodf * 18 + m],
          T_URFtoDLF[urftodlf * 18 + m],
          T_FRtoBR[frtobr * 18 + m],
          PARITY_MOVE[parity][m],
          (m / 3) | 0,
          stepCap,
        )
      ) {
        return true;
      }
      if (spent > stepCap) return false;
    }
    return false;
  }

  function startPhase2(d1: number, v: ViewState, maxD2: number, stepCap: number, leafBudget: number) {
    let urftodlf = v.urftodlf0;
    let frtobr = v.frtobr0;
    let parity = v.parity0;
    let urtoul = v.urtoul0;
    let ubtodf = v.ubtodf0;
    for (let i = 0; i < d1; i++) {
      const m = path[i];
      urftodlf = T_URFtoDLF[urftodlf * 18 + m];
      frtobr = T_FRtoBR[frtobr * 18 + m];
      parity = PARITY_MOVE[parity][m];
      urtoul = T_URtoUL[urtoul * 18 + m];
      ubtodf = T_UBtoDF[ubtodf * 18 + m];
    }
    const urtodf = T_merge[urtoul * 336 + ubtodf];
    const last = d1 === 0 ? 6 : (path[d1 - 1] / 3) | 0;
    const dA = T_sliceURtoDFParity[((N_SLICE2 * urtodf + frtobr) << 1) | parity];
    const dB = T_sliceURFtoDLFParity[((N_SLICE2 * urftodlf + frtobr) << 1) | parity];
    const d2min = dA > dB ? dA : dB;
    const d2Limit = Math.min(maxD2, bestLen - 1 - d1);
    const leafCap = Math.min(stepCap, spent + leafBudget);
    for (let d2 = d2min; d2 <= d2Limit; d2++) {
      if (phase2(d1, d2, urtodf, urftodlf, frtobr, parity, last, leafCap)) {
        bestLen = d1 + d2;
        bestMoves = mapViewSolution(Array.from(path.subarray(0, bestLen)), v);
        return;
      }
      if (spent >= leafCap) return;
    }
  }

  function phase1(
    depth: number,
    togo: number,
    flip: number,
    twist: number,
    slice: number,
    last: number,
    v: ViewState,
    maxD2: number,
    stepCap: number,
    leafBudget: number,
  ) {
    if (++spent > stepCap) return;
    if (T_sliceFlip[N_SLICE1 * flip + slice] > togo) return;
    if (T_sliceTwist[N_SLICE1 * twist + slice] > togo) return;
    if (togo === 0) {
      if (depth === 0 || !IN_MOVES2[path[depth - 1]]) {
        startPhase2(depth, v, maxD2, stepCap, leafBudget);
      }
      return;
    }
    const next = NEXT1[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      phase1(
        depth + 1,
        togo - 1,
        T_flip[flip * 18 + m],
        T_twist[twist * 18 + m],
        T_slice[slice * 18 + m],
        (m / 3) | 0,
        v,
        maxD2,
        stepCap,
        leafBudget,
      );
      if (spent > stepCap || bestLen <= targetLen) return;
    }
  }

  // Fast warm-up across all 6 views until first <=24-move solution tightens bestLen
  for (let d1 = 0; d1 <= 12 && d1 < bestLen && bestMoves === null && spent < totalNodesBudget; d1++) {
    for (let vi = 0; vi < 6 && bestMoves === null; vi++) {
      phase1(0, d1, views[vi].flip0, views[vi].twist0, views[vi].slice0, 6, views[vi], 15, spent + 40_000, 8_000);
    }
  }

  // Balanced 6-view deepening through d1=13 using full bestLen-1-d1 Phase-2 bound
  for (let d1 = 0; d1 <= 13 && d1 < bestLen && spent < totalNodesBudget && bestLen > targetLen; d1++) {
    const perView =
      d1 <= 8 ? 1_000_000 :
      d1 === 9 ? 700_000 :
      d1 === 10 ? 550_000 :
      d1 === 11 ? 550_000 :
      d1 === 12 ? 550_000 : 400_000;
    const maxD2 = 14;
    const leafBudget = d1 <= 8 ? 25_000 : d1 === 9 ? 10_000 : 4_500;
    for (let vi = 0; vi < 6 && spent < totalNodesBudget && bestLen > targetLen; vi++) {
      const stepCap = Math.min(totalNodesBudget, spent + perView);
      phase1(0, d1, views[vi].flip0, views[vi].twist0, views[vi].slice0, 6, views[vi], maxD2, stepCap, leafBudget);
    }
  }

  // Guaranteed fallback across views only if no <=24-move solution was found
  if (bestMoves === null) {
    bestLen = 36;
    for (let vi = 0; vi < 6 && bestMoves === null; vi++) {
      for (let d1 = 0; d1 <= 13 && bestMoves === null; d1++) {
        phase1(0, d1, views[vi].flip0, views[vi].twist0, views[vi].slice0, 6, views[vi], 18, spent + 300_000, 100_000);
      }
    }
  }

  return bestMoves ?? [];
}

const moveStr = (m: number) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
initAllTables();

for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const moves = solveCube(facelets, 13_500_000, 14);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveStr).join(' ') + '\n');
}

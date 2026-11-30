import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACE_NAMES = 'URFDLB';
const MOVE_NAMES: string[] = new Array(18);
for (let m = 0; m < 18; m++) {
  MOVE_NAMES[m] = FACE_NAMES[(m / 3) | 0] + (m % 3 === 0 ? '' : m % 3 === 1 ? '2' : "'");
}

type Cubie = { cp: Int8Array; co: Int8Array; ep: Int8Array; eo: Int8Array };

function newSolvedCubie(): Cubie {
  return {
    cp: new Int8Array([0, 1, 2, 3, 4, 5, 6, 7]),
    co: new Int8Array([0, 0, 0, 0, 0, 0, 0, 0]),
    ep: new Int8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
    eo: new Int8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  };
}

const SOLVED_FACELETS = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';

const f = (face: string, n: number): number => 9 * FACE_NAMES.indexOf(face) + n - 1;

const CORNER_FACELET: number[][] = [
  [f('U', 9), f('R', 1), f('F', 3)],
  [f('U', 7), f('F', 1), f('L', 3)],
  [f('U', 1), f('L', 1), f('B', 3)],
  [f('U', 3), f('B', 1), f('R', 3)],
  [f('D', 3), f('F', 9), f('R', 7)],
  [f('D', 1), f('L', 9), f('F', 7)],
  [f('D', 7), f('B', 9), f('L', 7)],
  [f('D', 9), f('R', 9), f('B', 7)],
];

const EDGE_FACELET: number[][] = [
  [f('U', 6), f('R', 2)],
  [f('U', 8), f('F', 2)],
  [f('U', 4), f('L', 2)],
  [f('U', 2), f('B', 2)],
  [f('D', 6), f('R', 8)],
  [f('D', 2), f('F', 8)],
  [f('D', 4), f('L', 8)],
  [f('D', 8), f('B', 8)],
  [f('F', 6), f('R', 4)],
  [f('F', 4), f('L', 6)],
  [f('B', 6), f('L', 4)],
  [f('B', 4), f('R', 6)],
];

const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

const BASIC = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

const FACE_MOVE_PERM: Int8Array[] = new Array(18);

for (let m = 0; m < 18; m++) {
  let cp = [0, 1, 2, 3, 4, 5, 6, 7];
  let co = [0, 0, 0, 0, 0, 0, 0, 0];
  let ep = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  let eo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const face = BASIC[(m / 3) | 0];
  const times = (m % 3) + 1;

  for (let r = 0; r < times; r++) {
    const ncp = new Array(8);
    const nco = new Array(8);
    const nep = new Array(12);
    const neo = new Array(12);

    for (let to = 0; to < 8; to++) {
      const from = face.cp[to];
      ncp[to] = cp[from];
      nco[to] = (co[from] + face.co[to]) % 3;
    }
    for (let to = 0; to < 12; to++) {
      const from = face.ep[to];
      nep[to] = ep[from];
      neo[to] = (eo[from] + face.eo[to]) % 2;
    }

    cp = ncp;
    co = nco;
    ep = nep;
    eo = neo;
  }

  const perm = new Int8Array(54);
  for (let i = 0; i < 54; i++) perm[i] = i;

  for (let to = 0; to < 8; to++) {
    const from = cp[to];
    const d = co[to];
    for (let k = 0; k < 3; k++) {
      perm[CORNER_FACELET[from][k]] = CORNER_FACELET[to][(k + d) % 3];
    }
  }
  for (let to = 0; to < 12; to++) {
    const from = ep[to];
    const d = eo[to];
    for (let k = 0; k < 2; k++) {
      perm[EDGE_FACELET[from][k]] = EDGE_FACELET[to][(k + d) % 2];
    }
  }

  FACE_MOVE_PERM[m] = perm;
}

function applyFaceletMove(facelets: string, move: number): string {
  const perm = FACE_MOVE_PERM[move];
  const out = facelets.split('');
  for (let oldPos = 0; oldPos < 54; oldPos++) {
    out[perm[oldPos]] = facelets[oldPos];
  }
  return out.join('');
}

function applyFaceletMoves(facelets: string, moves: number[]): string {
  let s = facelets;
  for (const m of moves) s = applyFaceletMove(s, m);
  return s;
}

function isSolvedFacelets(facelets: string): boolean {
  return facelets === SOLVED_FACELETS;
}

function faceletToCubie(facelets: string): Cubie {
  const s = facelets;
  const c = newSolvedCubie();

  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3) {
      const ch = s[CORNER_FACELET[i][ori]];
      if (ch === 'U' || ch === 'D') break;
      ori++;
    }
    if (ori === 3) throw new Error('bad corner orientation');

    const u = s[CORNER_FACELET[i][ori]];
    const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];

    let j = -1;
    for (let k = 0; k < 8; k++) {
      const cc = CORNER_COLOR[k];
      if (cc[0] === u && cc[1] === col1 && cc[2] === col2) {
        j = k;
        break;
      }
    }
    if (j < 0) throw new Error('bad corner');

    c.cp[i] = j;
    c.co[i] = ori;
  }

  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];

    let j = -1;
    let o = 0;
    for (let k = 0; k < 12; k++) {
      const ec = EDGE_COLOR[k];
      if (ec[0] === a && ec[1] === b) {
        j = k;
        o = 0;
        break;
      }
    }
    if (j < 0) {
      for (let k = 0; k < 12; k++) {
        const ec = EDGE_COLOR[k];
        if (ec[0] === b && ec[1] === a) {
          j = k;
          o = 1;
          break;
        }
      }
    }
    if (j < 0) throw new Error('bad edge');

    c.ep[i] = j;
    c.eo[i] = o;
  }

  return c;
}

const MOVE_CP: Int8Array[] = new Array(18);
const MOVE_CO: Int8Array[] = new Array(18);
const MOVE_EP: Int8Array[] = new Array(18);
const MOVE_EO: Int8Array[] = new Array(18);

for (let m = 0; m < 18; m++) {
  const c = faceletToCubie(applyFaceletMove(SOLVED_FACELETS, m));
  MOVE_CP[m] = c.cp;
  MOVE_CO[m] = c.co;
  MOVE_EP[m] = c.ep;
  MOVE_EO[m] = c.eo;
}

const _cp = new Int8Array(8);
const _co = new Int8Array(8);
const _ep = new Int8Array(12);
const _eo = new Int8Array(12);

function applyCubieMove(c: Cubie, move: number): void {
  const mcp = MOVE_CP[move];
  const mco = MOVE_CO[move];
  const mep = MOVE_EP[move];
  const meo = MOVE_EO[move];

  for (let i = 0; i < 8; i++) {
    const from = mcp[i];
    _cp[i] = c.cp[from];
    _co[i] = (c.co[from] + mco[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    const from = mep[i];
    _ep[i] = c.ep[from];
    _eo[i] = (c.eo[from] + meo[i]) % 2;
  }

  c.cp.set(_cp);
  c.co.set(_co);
  c.ep.set(_ep);
  c.eo.set(_eo);
}

function cubieIsSolved(c: Cubie): boolean {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}

function movesToString(moves: number[]): string {
  return moves.map((m) => MOVE_NAMES[m]).join(' ');
}

// ---------------------------------------------------------------------------
// Part 2: coordinates, move tables, pruning tables (two-phase, Kociemba
// style). Every table is derived from Part 1's cubie model, so all
// conventions are self-consistent by construction.
//
// Coordinates:
//   twist      0..2186   corner orientations (first 7 corners, base 3)
//   flip       0..2047   edge orientations (first 11 edges, base 2)
//   slice      0..494    positions of the 4 slice edges (colex rank of
//                        their position set; the solved set {8,9,10,11}
//                        ranks 494, kept as SLICE_HOME for BFS seeding)
//   cornerPerm 0..40319  permutation of the 8 corners (Lehmer rank)
//   udEdgePerm 0..40319  permutation of the 8 UD edges in positions 0..7
//   slicePerm  0..23     permutation of the 4 slice edges in positions 8..11
// ---------------------------------------------------------------------------

function binom(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
}

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];

function permRank(seq: ArrayLike<number>, n: number): number {
  let rank = 0;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (seq[j] < seq[i]) smaller++;
    rank += smaller * FACT[n - 1 - i];
  }
  return rank;
}

function permUnrank(rank: number, n: number): number[] {
  const avail = Array.from({ length: n }, (_, i) => i);
  const out: number[] = [];
  let r = rank;
  for (let i = n - 1; i >= 0; i--) {
    const idx = Math.floor(r / FACT[i]);
    r -= idx * FACT[i];
    out.push(avail.splice(idx, 1)[0]);
  }
  return out;
}

// -- coordinate extraction ---------------------------------------------------

function getTwist(c: Cubie): number {
  let v = 0;
  for (let i = 0; i < 7; i++) v = v * 3 + c.co[i];
  return v;
}

function getFlip(c: Cubie): number {
  let v = 0;
  for (let i = 0; i < 11; i++) v = v * 2 + c.eo[i];
  return v;
}

function getSlice(c: Cubie): number {
  let v = 0;
  let k = 0;
  for (let i = 0; i < 12; i++) {
    if (c.ep[i] >= 8) {
      k++;
      v += binom(i, k);
    }
  }
  return v;
}

function getCornerPerm(c: Cubie): number {
  return permRank(c.cp, 8);
}

function getUDEdgePerm(c: Cubie): number {
  return permRank(c.ep.subarray(0, 8), 8);
}

function getSlicePerm(c: Cubie): number {
  const s = [c.ep[8] - 8, c.ep[9] - 8, c.ep[10] - 8, c.ep[11] - 8];
  return permRank(s, 4);
}

const SLICE_HOME = getSlice(newSolvedCubie());

// -- representative cubies -----------------------------------------------------

function repTwist(v: number): Cubie {
  const c = newSolvedCubie();
  let sum = 0;
  let x = v;
  for (let i = 6; i >= 0; i--) {
    c.co[i] = x % 3;
    sum += c.co[i];
    x = Math.floor(x / 3);
  }
  c.co[7] = (3 - (sum % 3)) % 3;
  return c;
}

function repFlip(v: number): Cubie {
  const c = newSolvedCubie();
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    c.eo[i] = (v >> (10 - i)) & 1;
    sum += c.eo[i];
  }
  c.eo[11] = sum % 2;
  return c;
}

function repSlice(v: number): Cubie {
  // Colex unrank: positions q1<q2<q3<q4 with v = sum C(q_k, k).
  const q = [0, 0, 0, 0];
  let rem = v;
  for (let k = 4; k >= 1; k--) {
    let n = k - 1;
    while (binom(n + 1, k) <= rem) n++;
    q[k - 1] = n;
    rem -= binom(n, k);
  }
  const c = newSolvedCubie();
  const inSlicePos = new Set(q);
  let sliceCubie = 8;
  let udCubie = 0;
  for (let i = 0; i < 12; i++) {
    c.ep[i] = inSlicePos.has(i) ? sliceCubie++ : udCubie++;
  }
  return c;
}

function repCornerPerm(v: number): Cubie {
  const c = newSolvedCubie();
  const p = permUnrank(v, 8);
  for (let i = 0; i < 8; i++) c.cp[i] = p[i];
  return c;
}

function repUDEdgePerm(v: number): Cubie {
  const c = newSolvedCubie();
  const p = permUnrank(v, 8);
  for (let i = 0; i < 8; i++) c.ep[i] = p[i];
  return c;
}

function repSlicePerm(v: number): Cubie {
  const c = newSolvedCubie();
  const p = permUnrank(v, 4);
  for (let i = 0; i < 4; i++) c.ep[8 + i] = 8 + p[i];
  return c;
}

// -- move tables -----------------------------------------------------------------

const TWIST_MOVE = new Uint16Array(2187 * 18);
const FLIP_MOVE = new Uint16Array(2048 * 18);
const SLICE_MOVE = new Uint16Array(495 * 18);
const CORNPERM_MOVE = new Uint16Array(40320 * 18);
const UDEDGEPERM_MOVE = new Uint16Array(40320 * 18);
const SLICEPERM_MOVE = new Uint16Array(24 * 18);

function buildMoveTable(
  table: Uint16Array,
  count: number,
  rep: (v: number) => Cubie,
  get: (c: Cubie) => number,
): void {
  for (let v = 0; v < count; v++) {
    for (let m = 0; m < 18; m++) {
      const c = rep(v);
      applyCubieMove(c, m);
      table[v * 18 + m] = get(c);
    }
  }
}

// -- pruning tables ----------------------------------------------------------------

const PRUN_TWIST_SLICE = new Uint8Array(2187 * 495);
const PRUN_FLIP_SLICE = new Uint8Array(2048 * 495);
const PRUN_CORN_SLICE = new Uint8Array(40320 * 24);
const PRUN_EDGE_SLICE = new Uint8Array(40320 * 24);

function bfsPair(
  table: Uint8Array,
  sizeA: number,
  sizeB: number,
  moveA: Uint16Array,
  moveB: Uint16Array,
  moves: number[],
  seedA: number,
  seedB: number,
): void {
  table.fill(255);
  table[seedA * sizeB + seedB] = 0;
  // Frontier as parallel coordinate arrays: no division per node.
  let qa = new Int32Array(sizeA * sizeB);
  let qb = new Int32Array(sizeA * sizeB);
  let qn = 0;
  qa[qn] = seedA;
  qb[qn] = seedB;
  qn++;
  let depth = 0;
  while (qn > 0) {
    depth++;
    const na2 = new Int32Array(sizeA * sizeB);
    const nb2 = new Int32Array(sizeA * sizeB);
    let nn = 0;
    for (let i = 0; i < qn; i++) {
      const a = qa[i];
      const b = qb[i];
      const rowA = a * 18;
      const rowB = b * 18;
      for (const m of moves) {
        const na = moveA[rowA + m];
        const nb = moveB[rowB + m];
        const nidx = na * sizeB + nb;
        if (table[nidx] === 255) {
          table[nidx] = depth;
          na2[nn] = na;
          nb2[nn] = nb;
          nn++;
        }
      }
    }
    qa = na2;
    qb = nb2;
    qn = nn;
  }
}

const ALL_MOVES = Array.from({ length: 18 }, (_, i) => i);

function hPhase1(twist: number, flip: number, slice: number): number {
  const a = PRUN_TWIST_SLICE[twist * 495 + slice];
  const b = PRUN_FLIP_SLICE[flip * 495 + slice];
  return a > b ? a : b;
}

function hPhase2(corn: number, edge: number, slicePerm: number): number {
  const a = PRUN_CORN_SLICE[corn * 24 + slicePerm];
  const b = PRUN_EDGE_SLICE[edge * 24 + slicePerm];
  return a > b ? a : b;
}

function initCoordTables(): void {
  buildMoveTable(TWIST_MOVE, 2187, repTwist, getTwist);
  buildMoveTable(FLIP_MOVE, 2048, repFlip, getFlip);
  buildMoveTable(SLICE_MOVE, 495, repSlice, getSlice);
  buildMoveTable(CORNPERM_MOVE, 40320, repCornerPerm, getCornerPerm);
  buildMoveTable(UDEDGEPERM_MOVE, 40320, repUDEdgePerm, getUDEdgePerm);
  buildMoveTable(SLICEPERM_MOVE, 24, repSlicePerm, getSlicePerm);
}

function initTables(): void {
  initCoordTables();
  bfsPair(PRUN_TWIST_SLICE, 2187, 495, TWIST_MOVE, SLICE_MOVE, ALL_MOVES, 0, SLICE_HOME);
  bfsPair(PRUN_FLIP_SLICE, 2048, 495, FLIP_MOVE, SLICE_MOVE, ALL_MOVES, 0, SLICE_HOME);
  bfsPair(PRUN_CORN_SLICE, 40320, 24, CORNPERM_MOVE, SLICEPERM_MOVE, PHASE2_MOVES, 0, 0);
  bfsPair(PRUN_EDGE_SLICE, 40320, 24, UDEDGEPERM_MOVE, SLICEPERM_MOVE, PHASE2_MOVES, 0, 0);
}


// ---------------------------------------------------------------------------
// Part 3: search drivers + main program
// ---------------------------------------------------------------------------

const PHASE2_MOVES: number[] = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16];

function p3Clone(c: Cubie): Cubie {
  return {
    cp: new Int8Array(c.cp),
    co: new Int8Array(c.co),
    ep: new Int8Array(c.ep),
    eo: new Int8Array(c.eo),
  };
}

function p3Inverse(m: number): number {
  const face = (m / 3) | 0;
  const power = m % 3;
  const inv = power === 0 ? 2 : power === 2 ? 0 : 1;
  return face * 3 + inv;
}

function p3InSlice(c: Cubie): boolean {
  for (let i = 8; i < 12; i++) {
    if (c.ep[i] < 8) return false;
  }
  return true;
}

function p3FaceAllowed(face: number, prevFace: number): boolean {
  if (prevFace < 0) return true;
  if (face === prevFace) return false;
  // Opposite faces in URFDLB numbering are +3 apart (U/D, R/L, F/B);
  // they commute, so only one of the two orders needs exploring. (An
  // earlier draft used prevFace ^ 3, which pairs R with F instead -
  // that banned genuinely distinct sequences like R after F.)
  if (face === (prevFace + 3) % 6 && face < prevFace) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Phase 1 search
// ---------------------------------------------------------------------------

function solvePhase1Exact(
  c0: Cubie,
  depth: number,
  budget: { nodes: number },
): { moves: number[]; cube: Cubie } | null {
  if (budget.nodes <= 0) return null;
  const work = p3Clone(c0);
  const path: number[] = [];
  const t0 = getTwist(c0);
  const f0 = getFlip(c0);
  const s0 = getSlice(c0);

  const dfs = (
    twist: number,
    flip: number,
    slice: number,
    remaining: number,
    prevFace: number,
  ): boolean => {
    if (budget.nodes <= 0) return false;
    budget.nodes--;
    if (remaining === 0) {
      return twist === 0 && flip === 0 && p3InSlice(work);
    }
    if (hPhase1(twist, flip, slice) > remaining) return false;

    for (let face = 0; face < 6; face++) {
      if (!p3FaceAllowed(face, prevFace)) continue;
      for (let power = 0; power < 3; power++) {
        const m = face * 3 + power;
        const nt = TWIST_MOVE[twist * 18 + m];
        const nf = FLIP_MOVE[flip * 18 + m];
        const ns = SLICE_MOVE[slice * 18 + m];
        applyCubieMove(work, m);
        path.push(m);
        if (dfs(nt, nf, ns, remaining - 1, face)) return true;
        path.pop();
        applyCubieMove(work, p3Inverse(m));
      }
    }
    return false;
  };

  if (dfs(t0, f0, s0, depth, -1)) {
    return { moves: path.slice(), cube: p3Clone(work) };
  }
  return null;
}

function solvePhase1(
  c0: Cubie,
  maxDepth: number,
  budget: { nodes: number },
): { moves: number[]; cube: Cubie } | null {
  const t0 = getTwist(c0);
  const f0 = getFlip(c0);
  const s0 = getSlice(c0);
  const h0 = hPhase1(t0, f0, s0);
  for (let d = h0; d <= maxDepth; d++) {
    if (budget.nodes <= 0) return null;
    const work = p3Clone(c0);
    const path: number[] = [];

    const dfs = (
      twist: number,
      flip: number,
      slice: number,
      remaining: number,
      prevFace: number,
    ): boolean => {
      if (budget.nodes <= 0) return false;
      budget.nodes--;
      if (twist === 0 && flip === 0 && p3InSlice(work)) return true;
      if (remaining === 0) return false;
      if (hPhase1(twist, flip, slice) > remaining) return false;

      for (let face = 0; face < 6; face++) {
        if (!p3FaceAllowed(face, prevFace)) continue;
        for (let power = 0; power < 3; power++) {
          const m = face * 3 + power;
          const nt = TWIST_MOVE[twist * 18 + m];
          const nf = FLIP_MOVE[flip * 18 + m];
          const ns = SLICE_MOVE[slice * 18 + m];
          applyCubieMove(work, m);
          path.push(m);
          if (dfs(nt, nf, ns, remaining - 1, face)) return true;
          path.pop();
          applyCubieMove(work, p3Inverse(m));
        }
      }
      return false;
    };

    if (dfs(t0, f0, s0, d, -1)) {
      return { moves: path.slice(), cube: p3Clone(work) };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Phase 2 search (H subgroup)
// ---------------------------------------------------------------------------

function solvePhase2(
  cH: Cubie,
  maxDepth: number,
  budget: { nodes: number },
): number[] | null {
  // Coordinate-carrying IDA*: the move tables advance all three phase-2
  // coordinates, so a node costs a few array reads (recomputing Lehmer
  // ranks from the cubie per node, as a first draft did, is ~50x slower).
  const path: number[] = [];
  const startCorn = getCornerPerm(cH);
  const startEdge = getUDEdgePerm(cH);
  const startSlice = getSlicePerm(cH);
  const h0 = hPhase2(startCorn, startEdge, startSlice);

  const dfs = (
    corn: number,
    edge: number,
    slicePerm: number,
    remaining: number,
    prevFace: number,
  ): boolean => {
    if (budget.nodes <= 0) return false;
    budget.nodes--;
    if (corn === 0 && edge === 0 && slicePerm === 0) return true;
    if (remaining === 0) return false;
    if (hPhase2(corn, edge, slicePerm) > remaining) return false;

    for (let i = 0; i < PHASE2_MOVES.length; i++) {
      const m = PHASE2_MOVES[i];
      const face = (m / 3) | 0;
      if (!p3FaceAllowed(face, prevFace)) continue;
      path.push(m);
      const nc = CORNPERM_MOVE[corn * 18 + m];
      const ne = UDEDGEPERM_MOVE[edge * 18 + m];
      const ns = SLICEPERM_MOVE[slicePerm * 18 + m];
      if (dfs(nc, ne, ns, remaining - 1, face)) return true;
      path.pop();
    }
    return false;
  };

  for (let d = h0; d <= maxDepth; d++) {
    if (budget.nodes <= 0) return null;
    path.length = 0;
    if (dfs(startCorn, startEdge, startSlice, d, -1)) {
      return path.slice();
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Phase 1 endpoint enumeration: visit every phase-1 solution of exactly
// depth d1 (in DFS order) until the visitor returns true or the shared
// node budget runs out. One endpoint's phase-2 completion is usually
// long; enumerating many endpoints is where the short solutions are.
// ---------------------------------------------------------------------------

function enumeratePhase1(
  c0: Cubie,
  depth: number,
  budget: { nodes: number },
  visit: (cube: Cubie, moves: number[]) => boolean,
): void {
  const work = p3Clone(c0);
  const path: number[] = [];
  const t0 = getTwist(c0);
  const f0 = getFlip(c0);
  const s0 = getSlice(c0);
  let stop = false;

  const dfs = (
    twist: number,
    flip: number,
    slice: number,
    remaining: number,
    prevFace: number,
  ): void => {
    if (stop || budget.nodes <= 0) return;
    budget.nodes--;
    if (remaining === 0) {
      if (twist === 0 && flip === 0 && p3InSlice(work)) {
        if (visit(p3Clone(work), path.slice())) stop = true;
      }
      return;
    }
    if (hPhase1(twist, flip, slice) > remaining) return;

    for (let face = 0; face < 6 && !stop; face++) {
      if (!p3FaceAllowed(face, prevFace)) continue;
      for (let power = 0; power < 3; power++) {
        const m = face * 3 + power;
        const nt = TWIST_MOVE[twist * 18 + m];
        const nf = FLIP_MOVE[flip * 18 + m];
        const ns = SLICE_MOVE[slice * 18 + m];
        applyCubieMove(work, m);
        path.push(m);
        dfs(nt, nf, ns, remaining - 1, face);
        path.pop();
        applyCubieMove(work, p3Inverse(m));
        if (stop || budget.nodes <= 0) return;
      }
    }
  };

  dfs(t0, f0, s0, depth, -1);
}


// ---------------------------------------------------------------------------
// P1: multi-axis + inverse frames. The two-phase H subgroup is defined
// relative to the UD axis, so rotating the cube in space (which face
// pair plays the UD role) yields genuinely different phase-1 problems
// and different endpoint sets for the same position. The inverse
// position is a fourth frame: a solution for the inverse, read
// backwards with each move inverted, solves the original.
// ---------------------------------------------------------------------------

const POS3: number[][] = [];
const NRM3: number[][] = [];
for (let face = 0; face < 6; face++) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      let pos: number[], nrm: number[];
      if (face === 0) { nrm = [0, 1, 0]; pos = [c - 1, 1, r - 1]; }
      else if (face === 1) { nrm = [1, 0, 0]; pos = [1, 1 - r, 1 - c]; }
      else if (face === 2) { nrm = [0, 0, 1]; pos = [c - 1, 1 - r, 1]; }
      else if (face === 3) { nrm = [0, -1, 0]; pos = [c - 1, -1, 1 - r]; }
      else if (face === 4) { nrm = [-1, 0, 0]; pos = [-1, 1 - r, c - 1]; }
      else { nrm = [0, 0, -1]; pos = [1 - c, 1 - r, -1]; }
      POS3.push(pos); NRM3.push(nrm);
    }
  }
}
const FACELET_KEY = new Map<string, number>();
for (let i = 0; i < 54; i++) FACELET_KEY.set(POS3[i].join(',') + '|' + NRM3[i].join(','), i);

// rot 0: identity. rot 1: (x,y,z)->(x,z,-y), old F becomes U.
// rot 2: (x,y,z)->(-y,x,z), old R becomes U.
const ROT_FNS: ((v: number[]) => number[])[] = [
  (v) => [v[0], v[1], v[2]],
  (v) => [v[0], v[2], -v[1]],
  (v) => [-v[1], v[0], v[2]],
];
const ROT_PERM: number[][] = [];
const ROT_FACE_BACK: number[][] = []; // [rot][faceInRotatedFrame] = faceInOriginalFrame
for (let rot = 0; rot < 3; rot++) {
  const perm = new Array(54);
  for (let i = 0; i < 54; i++) {
    const p = ROT_FNS[rot](POS3[i]);
    const n = ROT_FNS[rot](NRM3[i]);
    perm[i] = FACELET_KEY.get(p.join(',') + '|' + n.join(','))!;
  }
  ROT_PERM.push(perm);
  const back = new Array(6);
  for (let f = 0; f < 6; f++) {
    const centerIdx = f * 9 + 4;
    const origIdx = perm.indexOf(centerIdx);
    back[f] = ((origIdx / 9) | 0);
  }
  ROT_FACE_BACK.push(back);
}

function rotateFacelets(s: string, rot: number): string {
  if (rot === 0) return s;
  const perm = ROT_PERM[rot];
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[perm[i]] = s[i];
  return out.join('');
}

function unrotateMoves(moves: number[], rot: number): number[] {
  if (rot === 0) return moves;
  const back = ROT_FACE_BACK[rot];
  return moves.map((m) => back[(m / 3) | 0] * 3 + (m % 3));
}

function cubieToFacelets(c: Cubie): string {
  const out = new Array(54);
  for (let face = 0; face < 6; face++) out[face * 9 + 4] = FACE_NAMES[face];
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 3; j++) {
      out[CORNER_FACELET[i][(j + c.co[i]) % 3]] = CORNER_COLOR[c.cp[i]][j];
    }
  }
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 2; j++) {
      out[EDGE_FACELET[i][(j + c.eo[i]) % 2]] = EDGE_COLOR[c.ep[i]][j];
    }
  }
  return out.join('');
}

function invertFacelets(s: string): string {
  const c = faceletToCubie(s);
  const inv: Cubie = {
    cp: new Int8Array(8), co: new Int8Array(8),
    ep: new Int8Array(12), eo: new Int8Array(12),
  };
  for (let i = 0; i < 8; i++) {
    inv.cp[c.cp[i]] = i;
    inv.co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[c.ep[i]] = i;
    inv.eo[c.ep[i]] = c.eo[i];
  }
  return cubieToFacelets(inv);
}

function invertMoveSeq(moves: number[]): number[] {
  const out: number[] = [];
  for (let i = moves.length - 1; i >= 0; i--) out.push(p3Inverse(moves[i]));
  return out;
}

// ---------------------------------------------------------------------------
// Full solve: anytime. A fast first solution sets the bar; then an
// improving loop over total length L enumerates phase-1 endpoints and
// keeps the best verified solution the node budget can buy.
// ---------------------------------------------------------------------------


// The improvement loop on its own, so other frames can run it against
// the incumbent's length without paying for their own Phase A: it
// enumerates phase-1 endpoints at total lengths below capLen and keeps
// anything shorter than the best length seen so far.
function improveLoop(
  c0: Cubie,
  facelets: string,
  budget: { nodes: number },
  capLen: number,
  h1: number,
  seed: number[] | null,
): number[] | null {
  const verified = (moves: number[]): boolean =>
    isSolvedFacelets(applyFaceletMoves(facelets, moves));
  let best: number[] | null = seed;
  let bestLen = seed ? Math.min(seed.length, capLen) : capLen;
  const PER_L_BUDGET = 400_000;
  for (let L = bestLen - 1; L >= h1 + 4 && budget.nodes > 0; L--) {
    const sub = { nodes: Math.min(budget.nodes, PER_L_BUDGET) };
    const d1Lo = Math.max(h1, L - 16);
    const d1Hi = Math.min(12, L);
    const splits: number[] = [];
    for (let d1 = d1Lo; d1 <= d1Hi; d1++) splits.push(d1);
    splits.sort((a, b) => Math.abs(a - (L - 11)) - Math.abs(b - (L - 11)));
    let found = false;
    for (const d1 of splits) {
      if (sub.nodes <= 0 || found) break;
      enumeratePhase1(c0, d1, sub, (cube, moves1) => {
        const r2 = solvePhase2(cube, L - d1, sub);
        if (r2) {
          const cand = moves1.concat(r2);
          if (cand.length < bestLen && verified(cand)) {
            best = cand;
            bestLen = cand.length;
            found = true;
            return true;
          }
        }
        return false;
      });
    }
    budget.nodes -= Math.min(budget.nodes, PER_L_BUDGET) - sub.nodes;
  }
  return best;
}

function solveFrame(facelets: string, budget: { nodes: number }, capLen: number): number[] | null {
  if (isSolvedFacelets(facelets)) return [];

  const c0 = faceletToCubie(facelets);
  const t0 = getTwist(c0);
  const f0 = getFlip(c0);
  const s0 = getSlice(c0);
  const h1 = hPhase1(t0, f0, s0);


  const verified = (moves: number[]): boolean =>
    isSolvedFacelets(applyFaceletMoves(facelets, moves));

  // Phase A: a first solution, quickly.
  let best: number[] | null = null;
  {
    const r1 = solvePhase1(c0, 12, budget);
    if (r1) {
      const r2 = solvePhase2(r1.cube, 20, budget);
      if (r2) {
        const cand = r1.moves.concat(r2);
        if (verified(cand)) best = cand;
      }
    }
  }
  if (!best && capLen === Infinity) {
    // Last resort, generously but FINITELY budgeted: an unbounded
    // search (an earlier draft used MAX_SAFE_INTEGER) could eat the
    // whole run's 60 s on one pathological cube and leave the rest
    // unanswered, which scores worse than one failed cube.
    const free = { nodes: 15_000_000 };
    const r1 = solvePhase1(c0, 12, free);
    if (r1) {
      const r2 = solvePhase2(r1.cube, 20, free);
      if (r2) {
        const cand = r1.moves.concat(r2);
        if (verified(cand)) best = cand;
      }
    }
  }
  if (!best) {
    // Practically unreachable (two-phase solves any legal cube at
    // these depths), but an empty answer for this cube beats throwing
    // and leaving every later cube unanswered.
    return null;
  }

  const improved = improveLoop(c0, facelets, budget, Math.min(best.length, capLen), h1, best);
  return improved ?? best;
}


function solveCubeMulti(facelets: string, nodeBudget: number): number[] {
  if (isSolvedFacelets(facelets)) return [];
  let best: number[] | null = null;
  // Per-frame budget shares with rollover: the first frame must not
  // starve the others (an earlier shared-pool version let frame 0 eat
  // all 3M nodes, so the extra frames never ran at all).
  const SHARES = [1_800_000, 400_000, 400_000, 400_000];
  let carry = 0;

  const frames: { fl: string; map: (m: number[]) => number[] }[] = [
    { fl: facelets, map: (m) => m },
    { fl: rotateFacelets(facelets, 1), map: (m) => unrotateMoves(m, 1) },
    { fl: rotateFacelets(facelets, 2), map: (m) => unrotateMoves(m, 2) },
    { fl: invertFacelets(facelets), map: (m) => invertMoveSeq(m) },
  ];

  for (let fi = 0; fi < frames.length; fi++) {
    const fr = frames[fi];
    const budget = { nodes: SHARES[fi] + carry };
    const cap = best ? best.length : Infinity;
    let got: number[] | null;
    if (fi === 0 || !best) {
      got = solveFrame(fr.fl, budget, cap);
    } else {
      const c0f = faceletToCubie(fr.fl);
      const h1f = hPhase1(getTwist(c0f), getFlip(c0f), getSlice(c0f));
      got = improveLoop(c0f, fr.fl, budget, cap, h1f, null);
    }
    carry = budget.nodes;
    if (got) {
      const mapped = fr.map(got);
      if (isSolvedFacelets(applyFaceletMoves(facelets, mapped))) {
        if (!best || mapped.length < best.length) best = mapped;
      }
    }
    if (best && best.length <= 15) break; // at par-1 or better: stop spending
  }
  return best ?? [];
}

// ---------------------------------------------------------------------------
// Main program
// ---------------------------------------------------------------------------

initTables();

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const entries = readdirSync(inputDir, { withFileTypes: true });
const ids = entries
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();

for (const id of ids) {
  const cubeFile = join(inputDir, id, 'cube.txt');
  const outDir = join(outputDir, id);
  const outFile = join(outDir, 'solution.txt');

  const facelets = readFileSync(cubeFile, 'utf8').trim();
  const solution = solveCubeMulti(facelets, 3000000);

  mkdirSync(outDir, { recursive: true });
  writeFileSync(outFile, movesToString(solution) + '\n');
}

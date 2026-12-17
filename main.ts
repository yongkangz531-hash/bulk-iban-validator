import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const file = readdirSync(inDir).find((f) => f.endsWith('.in'));
const buf = readFileSync(inDir + '/' + file);
const N = buf.length;

// Byte tables: MUL is 10 for a digit (one decimal digit in the rearranged
// number), 100 for a letter (its two-digit value 10-35), 0 for anything
// else. VAL is the digit, or the letter's value, upper and lower case alike.
// Bytes >= 0x80 (UTF-8 lead/continuation) map to 0, so a non-ASCII letter
// is never a leading letter and always breaks the pattern, as required.
const MUL = new Uint8Array(256);
const VAL = new Int8Array(256);
for (let c = 48; c <= 57; c++) { MUL[c] = 10; VAL[c] = c - 48; }
for (let c = 65; c <= 90; c++) { MUL[c] = 100; VAL[c] = c - 55; }
for (let c = 97; c <= 122; c++) { MUL[c] = 100; VAL[c] = c - 87; }

// Answers are 9 bytes ("CC VALID\n") or 11 ("CC INVALID\n" / "XX INVALID\n").
// One answer per input line; grow if the estimate is short.
let cap = N > 1048576 ? N >> 1 : 1048576;
let out = Buffer.allocUnsafe(cap);
let o = 0;

function grow() {
  const next = Buffer.allocUnsafe(cap * 2);
  out.copy(next, 0, 0, o);
  out = next;
  cap *= 2;
}

// Answer tails, copied after the two country bytes already written;
// a native copy beats nine byte stores per line at 100k lines.
const INV = Buffer.from(' INVALID\n');
const VALD = Buffer.from(' VALID\n');
function invalidTail() { INV.copy(out, o); o += 9; }

let i = 0;
while (i < N) {
  if (o + 11 > cap) grow();

  // First non-space byte of the line.
  let b = buf[i++];
  while (b === 32) {
    if (i >= N) { b = 10; break; }
    b = buf[i++];
  }
  if (b === 10) { // empty or spaces only
    out[o++] = 88; out[o++] = 88; invalidTail();
    continue;
  }
  const c1 = b >= 97 && b <= 122 ? b - 32 : b;

  // Second non-space byte.
  if (i >= N) { out[o++] = 88; out[o++] = 88; invalidTail(); break; }
  b = buf[i++];
  while (b === 32) {
    if (i >= N) { b = 10; break; }
    b = buf[i++];
  }
  if (b === 10) { // a single character: fewer than 2 leading letters
    out[o++] = 88; out[o++] = 88; invalidTail();
    continue;
  }
  const c2 = b >= 97 && b <= 122 ? b - 32 : b;

  if (c1 < 65 || c1 > 90 || c2 < 65 || c2 > 90) {
    const nl = buf.indexOf(10, i);
    i = nl < 0 ? N : nl + 1;
    out[o++] = 88; out[o++] = 88; invalidTail();
    continue;
  }
  out[o++] = c1; out[o++] = c2;

  // Check digits: the next two non-space bytes must both be digits.
  let head = (c1 - 55) * 100 + (c2 - 55);
  let ok = true;
  for (let k = 0; k < 2; k++) {
    if (i >= N) { ok = false; break; }
    b = buf[i++];
    while (b === 32) {
      if (i >= N) { b = 10; break; }
      b = buf[i++];
    }
    if (b < 48 || b > 57) { ok = false; break; }
    head = head * 10 + (b - 48);
  }
  if (!ok) {
    // A letter/punctuation in the check digits, or the line ended early.
    // If we stopped at the newline it is already consumed; otherwise skip
    // the rest of the line with the native search.
    if (b !== 10 && i <= N) {
      const nl = buf.indexOf(10, i);
      i = nl < 0 ? N : nl + 1;
    }
    invalidTail();
    continue;
  }

  // Body (characters 5 on): accumulate its decimal value, reducing mod 97
  // only when the accumulator nears 2^53 (acc < 9e13, times 100 stays
  // exact), so the modulo runs every 7-13 characters instead of per char.
  // The first four characters contribute head, appended after the body:
  // total = body * 10^6 + head, and 10^6 mod 97 = 27.
  let n = 4;
  let acc = 0;
  let bad = false;
  for (;;) {
    if (i >= N) break;
    b = buf[i++];
    if (b > 32) {
      const m = MUL[b];
      if (m === 0) { bad = true; break; }
      acc = acc * m + VAL[b];
      if (++n === 35) { bad = true; break; } // too long whatever follows
      if (acc > 9e13) acc %= 97;
    } else if (b === 10) {
      break;
    } else if (b !== 32) {
      bad = true; break;
    }
  }
  if (bad) {
    const nl = buf.indexOf(10, i);
    i = nl < 0 ? N : nl + 1;
    invalidTail();
    continue;
  }
  if (n >= 15 && ((acc % 97) * 27 + head) % 97 === 1) {
    VALD.copy(out, o); o += 7;
  } else {
    invalidTail();
  }
}

writeFileSync(outDir + '/' + file.slice(0, -3) + '.out', out.subarray(0, o));

// First to pass: JSONL object filter in Node 22.
//
// Keeps only the lines that are a single JSON object per RFC 8259,
// writing each passing line's original bytes unchanged plus one LF.
// Lines end at LF only: a CR is a byte of its line (JSON white space),
// so CRLF lines keep their CR, and a last line without LF still
// counts. Nothing is reformatted, reordered or re-escaped.
//
// A cheap byte pre-check skips JSON.parse for lines whose first
// non-white-space byte is not '{' or whose last is not '}' (arrays,
// strings, numbers, literals, blanks, most broken lines). Candidate
// lines are decided by JSON.parse itself, which follows the RFC
// grammar exactly: duplicate keys, __proto__, lone surrogate escapes
// and huge numbers pass; leading zeros, NaN, raw control characters
// in strings and trailing junk fail. Passing slices of the original
// buffer are concatenated, so bytes in are bytes out.

const fs = require("fs");
const { isUtf8 } = require("buffer");

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = fs.readdirSync(inputDir)[0];
const data: Buffer = fs.readFileSync(inputDir + "/" + name);

const LF = Buffer.from("\n");
const kept: Buffer[] = [];

function consider(start: number, end: number): void {
  // JSON white space here is space, tab and CR (LF ends the line).
  let a = start;
  while (a < end && (data[a] === 32 || data[a] === 9 || data[a] === 13)) a++;
  if (a >= end || data[a] !== 123) return; // not '{'
  let b = end - 1;
  while (b > a && (data[b] === 32 || data[b] === 9 || data[b] === 13)) b--;
  if (data[b] !== 125) return; // not '}'
  // JSON text is Unicode: bytes that are not valid UTF-8 cannot be
  // an object, even where a lossy decode would hide them in a string.
  if (!isUtf8(data.subarray(start, end))) return;
  let value: unknown;
  try {
    value = JSON.parse(data.toString("utf8", start, end));
  } catch {
    return;
  }
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    kept.push(data.subarray(start, end), LF);
  }
}

let start = 0;
for (let i = 0; i < data.length; i++) {
  if (data[i] === 10) {
    consider(start, i);
    start = i + 1;
  }
}
if (start < data.length) consider(start, data.length);

fs.writeFileSync(outputDir + "/" + name.slice(0, -2) + "out", Buffer.concat(kept));

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/yongkangz531-hash/bulk-iban-validator/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/yongkangz531-hash/bulk-iban-validator/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

# Fastest Bulk IBAN Checksum Validator in Node

Entry for the make.fun bounty [Fastest Bulk IBAN Checksum Validator in Node](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9).

`main.ts` reads the single file in `/input` (about 100k lines) and writes
one `CC VALID` / `CC INVALID` / `XX INVALID` answer per line to `/output`,
validating each line as an IBAN under ISO 13616 mod-97 with no country list.

How it stays fast:

- One pass over the raw bytes; spaces are skipped and lower case folded as
  bytes arrive, so there is no UTF-8 decode, no string splitting and no
  regular expression. Bytes >= 0x80 map to "invalid" in the tables, which
  is exactly how a non-ASCII letter must behave.
- Two 256-entry tables give each byte its decimal width (10 for a digit,
  100 for a letter's two-digit value) and value, so the body accumulates
  with one multiply-add per character.
- The accumulator is reduced mod 97 only when it nears 2^53, so the modulo
  runs every 7-13 characters instead of per character; the first four
  characters are folded in at the end via `body * 10^6 + head` with
  `10^6 mod 97 = 27`.
- A line that is already doomed (bad leading letters, a letter in the check
  digits, punctuation, or a 35th character) is abandoned immediately and
  the rest skipped with the native `Buffer.indexOf` newline search.
- Answers are written into a preallocated buffer, tails copied natively.

Verified byte-for-byte against the kit's three public examples (including
the 95,189-line practice test) and against an independent BigInt reference
on 60,009 generated lines (valid IBANs, single-character corruptions,
random junk with spaces, punctuation and non-ASCII letters), zero
mismatches.

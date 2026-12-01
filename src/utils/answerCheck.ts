/**
 * Normalizes mathematical and short-text answers for fair comparison.
 * Handles comma/dot decimals, whitespace, case insensitivity, unicode operators,
 * and multiple accepted answers separated by `|`.
 */
export function normalizeAnswerToken(raw: string): string {
  let s = raw.trim().toLowerCase();
  // Normalize unicode minus, multiplication, division, and spaces
  s = s
    .replace(/[−–—]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/\s+/g, ' ');

  // Normalize Indonesian decimal comma to dot when surrounded by digits (e.g. 2,5 -> 2.5)
  s = s.replace(/(\d),(\d)/g, '$1.$2');

  // Strip spaces around basic math symbols so "2x + 3" matches "2x+3"
  s = s.replace(/\s*([+\-*/=^(),])\s*/g, '$1');

  return s;
}

function tryParseNumeric(token: string): number | null {
  // Exact simple fraction e.g. -3/4
  const fracMatch = token.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (Number.isFinite(num) && Number.isFinite(den) && den !== 0) {
      return num / den;
    }
  }
  // Plain decimal/integer
  if (/^-?\d+(?:\.\d+)?$/.test(token)) {
    const val = Number(token);
    if (Number.isFinite(val)) return val;
  }
  return null;
}

export function isAnswerCorrect(userInput: string, expectedAnswerSpec: string): boolean {
  const normalizedInput = normalizeAnswerToken(userInput);
  if (!normalizedInput) return false;

  const acceptedVariants = expectedAnswerSpec
    .split('|')
    .map((part) => normalizeAnswerToken(part))
    .filter(Boolean);

  for (const variant of acceptedVariants) {
    if (normalizedInput === variant) {
      return true;
    }
    const inputNum = tryParseNumeric(normalizedInput);
    const expectedNum = tryParseNumeric(variant);
    if (inputNum !== null && expectedNum !== null) {
      if (Math.abs(inputNum - expectedNum) < 1e-6) {
        return true;
      }
    }
  }

  return false;
}

export function formatPrimaryAnswer(expectedAnswerSpec: string): string {
  const first = expectedAnswerSpec.split('|')[0]?.trim();
  return first || expectedAnswerSpec;
}

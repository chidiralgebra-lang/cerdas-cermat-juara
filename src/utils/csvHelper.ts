import {
  DifficultyLevel,
  OptionKey,
  Round1Question,
  Round2Question,
  Round3Question,
} from '../types/game';

/**
 * RFC-4180 compliant CSV parser with automatic delimiter detection (`,` vs `;`)
 * so files exported from both Google Sheets and Indonesian/European Excel import cleanly.
 */
export function parseCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '').trim();
  if (!text) return [];

  // Detect delimiter from first line outside quotes
  const firstLineEnd = text.search(/\r?\n/);
  const firstLine = firstLineEnd === -1 ? text : text.slice(0, firstLineEnd);
  let commas = 0;
  let semicolons = 0;
  let inQ = false;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') inQ = !inQ;
    else if (!inQ && ch === ',') commas++;
    else if (!inQ && ch === ';') semicolons++;
  }
  const delimiter = semicolons > commas ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== '')) {
    rows.push(row);
  }

  return rows;
}

function inferDifficulty(points: number, raw?: string): DifficultyLevel {
  const norm = (raw || '').trim().toLowerCase();
  if (norm === 'mudah' || norm === 'easy') return 'mudah';
  if (norm === 'sedang' || norm === 'medium') return 'sedang';
  if (norm === 'sulit' || norm === 'hard') return 'sulit';
  if (points <= 100) return 'mudah';
  if (points <= 200) return 'sedang';
  return 'sulit';
}

function parseIntSafe(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const cleaned = val.replace(/[^\d-]/g, '');
  const parsed = parseInt(cleaned, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function importRound1FromCsv(
  csvText: string,
  startingId: number
): { items: Round1Question[]; skipped: number } {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) return { items: [], skipped: 0 };

  // Detect optional header row
  const first = rows[0].map((c) => c.toLowerCase());
  const hasHeader =
    first[0]?.includes('soal') ||
    first[0]?.includes('pertanyaan') ||
    first[0]?.includes('question') ||
    first[1]?.includes('jawaban');

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const items: Round1Question[] = [];
  let skipped = 0;
  let nextId = startingId;

  for (const cols of dataRows) {
    // Support either [soal, jawaban, poin?, tingkat?] OR [no, soal, jawaban, poin?, tingkat?]
    let qText = cols[0] || '';
    let ansText = cols[1] || '';
    let ptsRaw = cols[2];
    let diffRaw = cols[3];

    if (/^\d+$/.test(qText) && cols.length >= 3 && cols[1] && cols[2]) {
      // Looks like leading number column: no, soal, jawaban, poin, tingkat
      qText = cols[1];
      ansText = cols[2];
      ptsRaw = cols[3];
      diffRaw = cols[4];
    }

    if (!qText.trim() || !ansText.trim()) {
      skipped++;
      continue;
    }

    const points = Math.max(10, Math.abs(parseIntSafe(ptsRaw, 100)));
    const difficulty = inferDifficulty(points, diffRaw);

    items.push({
      id: nextId++,
      question: qText.trim(),
      answer: ansText.trim(),
      difficulty,
      points,
      solvedByTeamId: null,
      locked: false,
    });
  }

  return { items, skipped };
}

const VALID_OPTIONS: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];

export function importRound2FromCsv(
  csvText: string,
  defaultPackageIndex: number
): { items: Round2Question[]; skipped: number } {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) return { items: [], skipped: 0 };

  const first = rows[0].map((c) => c.toLowerCase());
  const hasHeader =
    first.some((c) => c.includes('soal') || c.includes('pertanyaan') || c.includes('opsi_a'));

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const items: Round2Question[] = [];
  let skipped = 0;
  const now = Date.now();

  dataRows.forEach((cols, idx) => {
    // Format: paket_tim, soal, opsi_a, opsi_b, opsi_c, opsi_d, opsi_e, jawaban_benar, poin_giliran?, poin_rebutan?, potongan_salah?, pembahasan?
    // Also tolerate missing paket_tim (7+ cols where col[0] is not 1..4)
    let offset = 0;
    let packageIndex = defaultPackageIndex;

    const firstNum = parseInt(cols[0] || '', 10);
    if (Number.isInteger(firstNum) && firstNum >= 1 && firstNum <= 4 && cols.length >= 8) {
      packageIndex = firstNum - 1;
      offset = 1;
    }

    const question = cols[offset] || '';
    const optA = cols[offset + 1] || '';
    const optB = cols[offset + 2] || '';
    const optC = cols[offset + 3] || '';
    const optD = cols[offset + 4] || '';
    const optE = cols[offset + 5] || '';
    const correctRaw = (cols[offset + 6] || 'A').trim().toUpperCase().charAt(0) as OptionKey;
    const correctOption: OptionKey = VALID_OPTIONS.includes(correctRaw) ? correctRaw : 'A';

    if (!question.trim() || !optA.trim() || !optB.trim()) {
      skipped++;
      return;
    }

    const pointsTurnCorrect = Math.abs(parseIntSafe(cols[offset + 7], 100));
    const pointsStealCorrect = Math.abs(parseIntSafe(cols[offset + 8], 100));
    const pointsStealWrong = Math.abs(parseIntSafe(cols[offset + 9], 50));
    const explanation = (cols[offset + 10] || '').trim();

    items.push({
      id: `r2-csv-${now}-${idx}`,
      packageIndex,
      question: question.trim(),
      options: {
        A: optA.trim(),
        B: optB.trim(),
        C: optC.trim() || '-',
        D: optD.trim() || '-',
        E: optE.trim() || '-',
      },
      correctOption,
      pointsTurnCorrect,
      pointsStealCorrect,
      pointsStealWrong,
      explanation,
      status: 'unanswered',
      eliminatedOptions: [],
      attemptedStealTeamIds: [],
      solvedByTeamId: null,
      revealedAnswer: false,
    });
  });

  return { items, skipped };
}

export function importRound3FromCsv(
  csvText: string
): { items: Round3Question[]; skipped: number } {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) return { items: [], skipped: 0 };

  const first = rows[0].map((c) => c.toLowerCase());
  const hasHeader =
    first[0]?.includes('soal') ||
    first[0]?.includes('pertanyaan') ||
    first[0]?.includes('question') ||
    first[1]?.includes('jawaban');

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const items: Round3Question[] = [];
  let skipped = 0;
  const now = Date.now();

  dataRows.forEach((cols, idx) => {
    const question = cols[0] || '';
    const answer = cols[1] || '';
    if (!question.trim() || !answer.trim()) {
      skipped++;
      return;
    }

    const pointsCorrect = Math.abs(parseIntSafe(cols[2], 200));
    const pointsWrong = Math.abs(parseIntSafe(cols[3], 100));
    const explanation = (cols[4] || '').trim();

    items.push({
      id: `r3-csv-${now}-${idx}`,
      question: question.trim(),
      answer: answer.trim(),
      pointsCorrect,
      pointsWrong,
      explanation,
      status: 'open',
      solvedByTeamId: null,
      revealedAnswer: false,
      wrongAttemptsCount: 0,
      attemptedTeamIds: [],
    });
  });

  return { items, skipped };
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRound1ToCsv(questions: Round1Question[]): string {
  const header = 'soal,jawaban,poin,tingkat';
  const rows = questions.map((q) =>
    [q.question, q.answer, q.points, q.difficulty].map(escapeCsvCell).join(',')
  );
  return [header, ...rows].join('\n');
}

export function exportRound2ToCsv(questions: Round2Question[]): string {
  const header =
    'paket_tim,soal,opsi_a,opsi_b,opsi_c,opsi_d,opsi_e,jawaban_benar,poin_giliran,poin_rebutan,potongan_salah,pembahasan';
  const sorted = [...questions].sort((a, b) => a.packageIndex - b.packageIndex);
  const rows = sorted.map((q) =>
    [
      q.packageIndex + 1,
      q.question,
      q.options.A,
      q.options.B,
      q.options.C,
      q.options.D,
      q.options.E,
      q.correctOption,
      q.pointsTurnCorrect,
      q.pointsStealCorrect,
      q.pointsStealWrong,
      q.explanation || '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

export function exportRound3ToCsv(questions: Round3Question[]): string {
  const header = 'soal,jawaban,poin_benar,potongan_salah,pembahasan';
  const rows = questions.map((q) =>
    [q.question, q.answer, q.pointsCorrect, q.pointsWrong, q.explanation || '']
      .map(escapeCsvCell)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

export function downloadCsvTemplate(filename: string, content: string): void {
  const bom = '\uFEFF';
  const blob = new Blob([bom + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const CSV_TEMPLATE_ROUND1 = [
  'soal,jawaban,poin,tingkat',
  '"25 + 37 = ?",62,100,mudah',
  '"18 × 12 = ?",216,200,sedang',
  '"√625 + 3³ = ?",52,300,sulit',
].join('\n');

export const CSV_TEMPLATE_ROUND2 = [
  'paket_tim,soal,opsi_a,opsi_b,opsi_c,opsi_d,opsi_e,jawaban_benar,poin_giliran,poin_rebutan,potongan_salah,pembahasan',
  '1,"Hasil dari 20% × 350 adalah?",50,60,70,80,90,C,100,100,50,"20/100 × 350 = 70"',
  '2,"Suku ke-6 barisan 3, 7, 11, 15, ... adalah?",19,21,23,25,27,C,100,100,50,"U6 = 3 + 5×4 = 23"',
].join('\n');

export const CSV_TEMPLATE_ROUND3 = [
  'soal,jawaban,poin_benar,potongan_salah,pembahasan',
  '"Jumlah sudut dalam segitiga (dalam derajat) adalah?",180,200,100,"Jumlah sudut segitiga selalu 180 derajat."',
  '"Nama sisi terpanjang pada segitiga siku-siku adalah?",hipotenusa|sisi miring,200,100,"Sisi di depan sudut siku-siku disebut hipotenusa."',
].join('\n');

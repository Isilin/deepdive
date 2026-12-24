const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export const toRoman = (value: number): string =>
  ROMAN[value - 1] ?? String(value);

interface Classes {
  class: number;
  classMin: number | null;
  classMax: number | null;
}

/** "II", or the range its author shows: "I-III". */
export const formatClass = (program: Classes): string =>
  program.classMin !== null && program.classMax !== null
    ? `${toRoman(program.classMin)}-${toRoman(program.classMax)}`
    : toRoman(program.class);

export const formatCost = (cost: number): string =>
  `${cost} ${cost > 1 ? 'classes' : 'classe'}`;

/** "V2" gives "V3", "2.0" gives "2.1". */
export const nextVersionLabel = (label: string): string =>
  /\d/.test(label)
    ? label.replace(/\d+(?=\D*$)/, (digits) => String(Number(digits) + 1))
    : `${label} 2`;

const DATE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' });

/** Timestamps come from Postgres: "2026-12-24 18:22:12.1+00". */
export const formatDate = (timestamp: string): string => {
  const date = new Date(
    timestamp.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00'),
  );
  return Number.isNaN(date.getTime()) ? '' : DATE.format(date);
};

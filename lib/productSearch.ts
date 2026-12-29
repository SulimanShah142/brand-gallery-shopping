const NON_SEARCHABLE_FIELD =
  /^(?:id|categoryId|createdAt|updatedAt|deletedAt|syncedAt)$/i;
const MEDIA_FIELD = /(?:image|photo|thumbnail|video|avatar|blob|binary)/i;
const WORD_SEPARATORS = /[\s,.;:!?()[\]{}"'`~@#$%^&*+=|\\/-]+/;
const LOCAL_DIGITS = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹';

function normalizeSearchText(value: string): string {
  const normalized = value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/(\d),(?=\d)/g, '$1');

  return Array.from(normalized, (character) => {
    const digitIndex = LOCAL_DIGITS.indexOf(character);
    return digitIndex === -1
      ? character
      : String(digitIndex % 10);
  }).join('');
}

function searchableText(value: unknown, fieldName = ''): string {
  if (
    NON_SEARCHABLE_FIELD.test(fieldName) ||
    MEDIA_FIELD.test(fieldName) ||
    value === null ||
    value === undefined
  ) {
    return '';
  }

  if (Array.isArray(value)) {
    return value.map((item) => searchableText(item)).filter(Boolean).join(' ');
  }

  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([key, item]) => searchableText(item, key))
      .filter(Boolean)
      .join(' ');
  }

  if (typeof value !== 'string') {
    return String(value);
  }

  const trimmed = value.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (typeof parsed === 'object' && parsed !== null) {
        return searchableText(parsed);
      }
    } catch {
      // Preserve ordinary text when it is not valid JSON.
    }
  }

  return trimmed;
}

function editDistanceAtMost(left: string, right: string, limit: number): boolean {
  const leftCharacters = Array.from(left);
  const rightCharacters = Array.from(right);
  if (Math.abs(leftCharacters.length - rightCharacters.length) > limit) {
    return false;
  }

  let previousRow = Array.from(
    { length: rightCharacters.length + 1 },
    (_, index) => index
  );

  for (let leftIndex = 1; leftIndex <= leftCharacters.length; leftIndex += 1) {
    const currentRow = [leftIndex];
    let rowMinimum = leftIndex;

    for (let rightIndex = 1; rightIndex <= rightCharacters.length; rightIndex += 1) {
      const substitutionCost =
        leftCharacters[leftIndex - 1] === rightCharacters[rightIndex - 1] ? 0 : 1;
      const distance = Math.min(
        previousRow[rightIndex] + 1,
        currentRow[rightIndex - 1] + 1,
        previousRow[rightIndex - 1] + substitutionCost
      );
      currentRow.push(distance);
      rowMinimum = Math.min(rowMinimum, distance);
    }

    if (rowMinimum > limit) {
      return false;
    }
    previousRow = currentRow;
  }

  return previousRow[rightCharacters.length] <= limit;
}

function matchesTerm(term: string, haystack: string, words: string[]): boolean {
  if (haystack.includes(term)) {
    return true;
  }

  const allowedDistance = term.length <= 3 ? 0 : term.length <= 6 ? 1 : 2;
  return words.some(
    (word) =>
      Math.abs(word.length - term.length) <= allowedDistance &&
      editDistanceAtMost(term, word, allowedDistance)
  );
}

export function matchesProductSearch(product: unknown, query: string): boolean {
  const normalizedQuery = normalizeSearchText(query).trim();
  if (!normalizedQuery) {
    return true;
  }

  if (!product || typeof product !== 'object') {
    return false;
  }

  const haystack = normalizeSearchText(searchableText(product));
  const terms = normalizedQuery.split(WORD_SEPARATORS).filter(Boolean);
  if (terms.length === 0) {
    return true;
  }

  const words = haystack.split(WORD_SEPARATORS).filter(Boolean);
  return terms.every((term) => matchesTerm(term, haystack, words));
}

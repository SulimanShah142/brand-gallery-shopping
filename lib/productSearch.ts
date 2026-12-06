const SEARCHABLE_PRODUCT_FIELDS = [
  'name',
  'namePs',
  'name_ps',
  'nameFa',
  'name_fa',
  'productName',
  'productNamePs',
  'productNameFa',
  'description',
  'descriptionPs',
  'description_ps',
  'descriptionFa',
  'description_fa',
  'usageInstructions',
  'usageInstructionsPs',
  'usage_instructions',
  'usage_instructions_ps',
  'usageInstructionsFa',
  'usage_instructions_fa',
  'availableSizes',
  'available_sizes',
  'availableColors',
  'available_colors',
  'availableColorsPs',
  'available_colors_ps',
  'availableColorsFa',
  'available_colors_fa',
  'categoryName',
  'category_name',
  'category',
  'brand',
  'material',
  'materials',
  'tags',
  'keywords',
  'features',
  'details',
  'specifications',
] as const;

function searchableText(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  if (Array.isArray(value)) {
    return value.map(searchableText).filter(Boolean).join(' ');
  }

  if (typeof value === 'object') {
    return Object.values(value).map(searchableText).filter(Boolean).join(' ');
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
      // Keep ordinary text intact when it is not valid JSON.
    }
  }

  return trimmed;
}

export function matchesProductSearch(product: unknown, query: string): boolean {
  const terms = query
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (terms.length === 0) {
    return true;
  }

  if (!product || typeof product !== 'object') {
    return false;
  }

  const record = product as Record<string, unknown>;
  const haystack = SEARCHABLE_PRODUCT_FIELDS
    .map((field) => searchableText(record[field]))
    .join(' ')
    .normalize('NFKC')
    .toLowerCase();

  return terms.every((term) => haystack.includes(term));
}

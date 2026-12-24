import { ContentType, HumanCodePrefix } from '@/types/domain';

export const TYPE_TO_PREFIX: Record<ContentType, HumanCodePrefix> = {
  book: 'BK',
  chapter: 'CH',
  section: 'SEC',
  subsection: 'SUB',
  block: 'BLK',
  group: 'GRP',
  procedure: 'PRC',
  step: 'STP',
  safety: 'WRN',
  table: 'TBL',
  figure: 'FIG',
  template: 'TPL',
  stylesheet: 'STY',
  glossary: 'TRM',
  translation: 'TRN',
  release: 'REL',
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HUMAN_CODE_REGEX = /^ITL-[A-Z]{2,4}-\d{6}$/;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function isValidHumanCode(value: string): boolean {
  return HUMAN_CODE_REGEX.test(value);
}

/**
 * Generates an immutable UUID v4 using Web Crypto API when available,
 * falling back to crypto.getRandomValues for older runtimes.
 */
export function generateUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function formatHumanCode(prefix: HumanCodePrefix, sequenceNumber: number): string {
  return `ITL-${prefix}-${String(sequenceNumber).padStart(6, '0')}`;
}

export function generatePlacementId(): string {
  return generateUuid();
}

export class SequenceAllocator {
  private counters: Record<string, number>;

  constructor(initial: Record<string, number> = {}) {
    this.counters = { ...initial };
  }

  next(prefix: HumanCodePrefix): string {
    const current = this.counters[prefix] ?? 0;
    const nextVal = current + 1;
    this.counters[prefix] = nextVal;
    return formatHumanCode(prefix, nextVal);
  }

  nextForType(type: ContentType): string {
    return this.next(TYPE_TO_PREFIX[type]);
  }

  peek(prefix: HumanCodePrefix): number {
    return this.counters[prefix] ?? 0;
  }

  /**
   * Ensures imported legacy human codes never collide with future allocations.
   */
  observe(code: string): void {
    const match = /^ITL-([A-Z]{2,4})-(\d{6})$/.exec(code);
    if (!match) return;
    const prefix = match[1];
    const num = Number.parseInt(match[2], 10);
    if (Number.isFinite(num) && num > (this.counters[prefix] ?? 0)) {
      this.counters[prefix] = num;
    }
  }

  snapshot(): Record<string, number> {
    return { ...this.counters };
  }
}

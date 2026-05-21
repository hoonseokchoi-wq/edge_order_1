import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import * as XLSX from 'xlsx';
import { exportToCSV, exportToXLSX } from './fileExporter';
import type { JudgedMaterial } from '../types';

/**
 * Property 9: CSV/XLSX 내보내기 라운드트립
 * Validates: 요구사항 6 인수조건 2, 3 / 요구사항 7
 *
 * For any 발주 대상 자재 목록에서, 내보낸 후 다시 파싱하면 원본 자재의 모든 표시 필드
 * (번호, 담당자명, 거래처명, 자재코드, 색상, 자재명, 규격여부, 현재고량, 최소재고,
 *  총발주량, 자재청구량합계, 예상가용재고, 안전재고비율, 발주사유)가 보존되어야 한다.
 */

/** jsdom Blob에서 텍스트를 읽는 헬퍼 */
function readBlobAsText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

/** jsdom Blob에서 ArrayBuffer를 읽는 헬퍼 */
function readBlobAsArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}


/** CSV 텍스트를 파싱하여 헤더와 행 배열로 반환 */
function parseCSVText(text: string): Record<string, string>[] {
  const clean = text.replace('\uFEFF', '');
  const lines = clean.split('\r\n').filter((l) => l.length > 0);
  if (lines.length < 2) return [];

  const headers = parseCSVLine(lines[0]);
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? '';
    });
    rows.push(row);
  }
  return rows;
}

/** CSV 한 줄을 파싱 (따옴표 이스케이프 처리) */
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current);
  return result;
}

/**
 * JudgedMaterial arbitrary 생성기
 * - 문자열 필드에 쉼표, 따옴표, 줄바꿈 등 CSV 특수문자를 포함할 수 있도록 함
 * - 안전재고비율은 null 또는 양수
 * - 발주사유는 가능한 사유 조합
 */
const safeStringArb = fc.stringOf(
  fc.constantFrom('가', '나', '다', 'A', 'B', 'C', '1', '2', '-', ' '),
  { minLength: 1, maxLength: 8 },
);

const judgedMaterialArb = fc.record({
  번호: fc.integer({ min: 1, max: 9999 }),
  담당자명: safeStringArb,
  거래처명: safeStringArb,
  자재코드: fc.stringOf(fc.constantFrom('M', 'A', 'T', '-', '0', '1', '2', '3'), { minLength: 1, maxLength: 8 }),
  색상: fc.constantFrom('RED', 'BLUE', 'GREEN', '흰색', '검정'),
  자재명: safeStringArb,
  규격여부: fc.constantFrom('Y', 'N'),
  현재고량: fc.nat({ max: 10000 }),
  최소재고: fc.nat({ max: 1000 }),
  총발주량: fc.nat({ max: 5000 }),
  날짜별청구량: fc.constant({} as Record<string, number>),
  발주방침: fc.constant(''),
  최소발주량: fc.nat({ max: 100 }),
  리드타임: fc.nat({ max: 30 }),
  발주단위: fc.nat({ max: 50 }),
  자재청구량합계: fc.nat({ max: 5000 }),
  예상가용재고: fc.integer({ min: -1000, max: 10000 }),
  안전재고비율: fc.oneof(
    fc.double({ min: 0, max: 500, noNaN: true, noDefaultInfinity: true }),
    fc.constant(null),
  ),
  발주대상여부: fc.constant(true),
  발주사유: fc.subarray(['안전재고 미달', '예상가용재고 부족'], { minLength: 0, maxLength: 2 }),
}) as fc.Arbitrary<JudgedMaterial>;

/** 안전재고비율을 표시 문자열로 변환 (exportToCSV/XLSX와 동일한 로직) */
function formatSafetyRatio(value: number | null): string {
  return value == null ? '' : `${value.toFixed(2)}%`;
}


describe('Feature: purchase-order-auto-selection, Property 9: CSV/XLSX 내보내기 라운드트립', () => {
  it('CSV 라운드트립: 내보낸 후 파싱하면 모든 표시 필드가 보존된다', async () => {
    /**
     * **Validates: Requirements 6 인수조건 2, 3 / Requirements 7**
     */
    await fc.assert(
      fc.asyncProperty(
        fc.array(judgedMaterialArb, { minLength: 1, maxLength: 10 }),
        async (materials) => {
          const blob = exportToCSV(materials);
          const text = await readBlobAsText(blob);
          const parsed = parseCSVText(text);

          expect(parsed.length).toBe(materials.length);

          for (let i = 0; i < materials.length; i++) {
            const original = materials[i];
            const row = parsed[i];

            expect(row['번호']).toBe(String(original.번호));
            expect(row['담당자명']).toBe(original.담당자명);
            expect(row['거래처명']).toBe(original.거래처명);
            expect(row['자재코드']).toBe(original.자재코드);
            expect(row['색상']).toBe(original.색상);
            expect(row['자재명']).toBe(original.자재명);
            expect(row['규격여부']).toBe(original.규격여부);
            expect(row['현재고량']).toBe(String(original.현재고량));
            expect(row['최소재고']).toBe(String(original.최소재고));
            expect(row['총발주량']).toBe(String(original.총발주량));
            expect(row['자재청구량합계']).toBe(String(original.자재청구량합계));
            expect(row['예상가용재고']).toBe(String(original.예상가용재고));
            expect(row['안전재고비율']).toBe(formatSafetyRatio(original.안전재고비율));
            expect(row['발주사유']).toBe(original.발주사유.join(', '));
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('XLSX 라운드트립: 내보낸 후 파싱하면 모든 표시 필드가 보존된다', async () => {
    /**
     * **Validates: Requirements 6 인수조건 2, 3 / Requirements 7**
     */
    await fc.assert(
      fc.asyncProperty(
        fc.array(judgedMaterialArb, { minLength: 1, maxLength: 10 }),
        async (materials) => {
          const blob = exportToXLSX(materials);
          const buffer = await readBlobAsArrayBuffer(blob);
          const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const parsed = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);

          expect(parsed.length).toBe(materials.length);

          for (let i = 0; i < materials.length; i++) {
            const original = materials[i];
            const row = parsed[i];

            expect(Number(row['번호'])).toBe(original.번호);
            expect(String(row['담당자명'])).toBe(original.담당자명);
            expect(String(row['거래처명'])).toBe(original.거래처명);
            expect(String(row['자재코드'])).toBe(original.자재코드);
            expect(String(row['색상'])).toBe(original.색상);
            expect(String(row['자재명'])).toBe(original.자재명);
            expect(String(row['규격여부'])).toBe(original.규격여부);
            expect(Number(row['현재고량'])).toBe(original.현재고량);
            expect(Number(row['최소재고'])).toBe(original.최소재고);
            expect(Number(row['총발주량'])).toBe(original.총발주량);
            expect(Number(row['자재청구량합계'])).toBe(original.자재청구량합계);
            expect(Number(row['예상가용재고'])).toBe(original.예상가용재고);
            expect(String(row['안전재고비율'] ?? '')).toBe(formatSafetyRatio(original.안전재고비율));
            expect(String(row['발주사유'] ?? '')).toBe(original.발주사유.join(', '));
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

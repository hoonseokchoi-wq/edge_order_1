import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { filterMaterials, sortMaterials } from './filterUtils';
import type { JudgedMaterial, FilterState, SortConfig } from '../types';

/**
 * Property 7: 검색 필터링 정확성
 * Validates: 요구사항 5 인수조건 1, 2
 *
 * For any 자재 목록과 검색어에서, 검색 결과에 포함된 모든 자재의 자재코드 또는 자재명에는
 * 검색어가 포함되어야 하며, 검색어가 포함된 모든 자재가 결과에 있어야 한다.
 */

const emptyFilters: FilterState = { 담당자명: null, 거래처명: null, 발주사유: null };

/** JudgedMaterial 생성용 arbitrary */
const judgedMaterialArb = fc.record({
  번호: fc.nat({ max: 9999 }),
  담당자명: fc.stringOf(fc.constantFrom('김', '이', '박', '최', '정', '홍'), { minLength: 1, maxLength: 3 }),
  거래처명: fc.stringOf(fc.constantFrom('A', 'B', 'C', '사', '주'), { minLength: 1, maxLength: 5 }),
  자재코드: fc.stringOf(fc.constantFrom('M', 'A', 'T', '-', '0', '1', '2', 'P', 'L'), { minLength: 1, maxLength: 10 }),
  색상: fc.constant('흰색'),
  자재명: fc.stringOf(fc.constantFrom('알', '루', '미', '늄', '스', '테', '인', '봉', '재', '판', ' '), { minLength: 1, maxLength: 10 }),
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
  안전재고비율: fc.oneof(fc.double({ min: 0, max: 500, noNaN: true }), fc.constant(null)),
  발주대상여부: fc.boolean(),
  발주사유: fc.subarray(['안전재고 미달', '예상가용재고 부족']),
}) as fc.Arbitrary<JudgedMaterial>;

/** 검색어 arbitrary — 자재코드/자재명에 사용되는 문자 풀에서 생성 */
const searchQueryArb = fc.stringOf(
  fc.constantFrom('M', 'A', 'T', '-', '0', '1', '2', 'P', 'L', '알', '루', '미', '늄', '스', '테', '인', '봉', '재', '판'),
  { minLength: 1, maxLength: 4 },
);

describe('Feature: purchase-order-auto-selection, Property 7: 검색 필터링 정확성', () => {
  it('soundness: 검색 결과의 모든 자재는 자재코드 또는 자재명에 검색어를 포함한다', () => {
    /**
     * **Validates: Requirements 5 인수조건 1, 2**
     */
    fc.assert(
      fc.property(
        fc.array(judgedMaterialArb, { minLength: 0, maxLength: 20 }),
        searchQueryArb,
        (materials, query) => {
          const results = filterMaterials(materials, query, emptyFilters);
          const lowerQuery = query.toLowerCase();

          for (const m of results) {
            const inCode = m.자재코드.toLowerCase().includes(lowerQuery);
            const inName = m.자재명.toLowerCase().includes(lowerQuery);
            expect(inCode || inName).toBe(true);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('completeness: 자재코드 또는 자재명에 검색어가 포함된 모든 자재가 결과에 있다', () => {
    /**
     * **Validates: Requirements 5 인수조건 1, 2**
     */
    fc.assert(
      fc.property(
        fc.array(judgedMaterialArb, { minLength: 0, maxLength: 20 }),
        searchQueryArb,
        (materials, query) => {
          const results = filterMaterials(materials, query, emptyFilters);
          const lowerQuery = query.toLowerCase();

          const expected = materials.filter((m) => {
            return (
              m.자재코드.toLowerCase().includes(lowerQuery) ||
              m.자재명.toLowerCase().includes(lowerQuery)
            );
          });

          expect(results.length).toBe(expected.length);

          // 모든 기대 자재가 결과에 포함되어야 한다
          for (const m of expected) {
            expect(results).toContain(m);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('빈 검색어는 모든 자재를 반환한다', () => {
    /**
     * **Validates: Requirements 5 인수조건 1, 2**
     */
    fc.assert(
      fc.property(
        fc.array(judgedMaterialArb, { minLength: 0, maxLength: 20 }),
        (materials) => {
          const results = filterMaterials(materials, '', emptyFilters);
          expect(results.length).toBe(materials.length);
        },
      ),
      { numRuns: 100 },
    );
  });
});


/**
 * Property 8: 컬럼 정렬 정확성
 * Validates: 요구사항 5 인수조건 4
 *
 * For any 자재 목록과 정렬 컬럼/방향에서, 정렬 후 인접한 두 자재 i, i+1에 대해
 * 오름차순이면 items[i][column] <= items[i+1][column],
 * 내림차순이면 items[i][column] >= items[i+1][column]이어야 한다.
 */

/** 숫자 컬럼 목록 */
const numericColumns = ['번호', '현재고량', '최소재고', '총발주량', '자재청구량합계', '예상가용재고', '최소발주량', '리드타임', '발주단위'] as const;

/** 문자열 컬럼 목록 */
const stringColumns = ['자재코드', '자재명', '담당자명', '거래처명', '색상', '규격여부', '발주방침'] as const;

const allSortableColumns = [...numericColumns, ...stringColumns];

/** 정렬 방향 arbitrary */
const directionArb = fc.constantFrom<'asc' | 'desc'>('asc', 'desc');

/** 정렬 컬럼 arbitrary */
const sortColumnArb = fc.constantFrom(...allSortableColumns);

describe('Feature: purchase-order-auto-selection, Property 8: 컬럼 정렬 정확성', () => {
  it('숫자 컬럼 정렬: 인접한 두 자재가 정렬 방향에 맞는 순서를 유지한다', () => {
    /**
     * **Validates: Requirements 5 인수조건 4**
     */
    fc.assert(
      fc.property(
        fc.array(judgedMaterialArb, { minLength: 0, maxLength: 20 }),
        fc.constantFrom(...numericColumns),
        directionArb,
        (materials, column, direction) => {
          const sortConfig: SortConfig = { column, direction };
          const sorted = sortMaterials(materials, sortConfig);

          for (let i = 0; i < sorted.length - 1; i++) {
            const curr = (sorted[i] as unknown as Record<string, unknown>)[column] as number;
            const next = (sorted[i + 1] as unknown as Record<string, unknown>)[column] as number;

            if (direction === 'asc') {
              expect(curr).toBeLessThanOrEqual(next);
            } else {
              expect(curr).toBeGreaterThanOrEqual(next);
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('문자열 컬럼 정렬: 인접한 두 자재가 정렬 방향에 맞는 순서를 유지한다', () => {
    /**
     * **Validates: Requirements 5 인수조건 4**
     */
    fc.assert(
      fc.property(
        fc.array(judgedMaterialArb, { minLength: 0, maxLength: 20 }),
        fc.constantFrom(...stringColumns),
        directionArb,
        (materials, column, direction) => {
          const sortConfig: SortConfig = { column, direction };
          const sorted = sortMaterials(materials, sortConfig);

          for (let i = 0; i < sorted.length - 1; i++) {
            const curr = String((sorted[i] as unknown as Record<string, unknown>)[column] ?? '');
            const next = String((sorted[i + 1] as unknown as Record<string, unknown>)[column] ?? '');
            const cmp = curr.localeCompare(next);

            if (direction === 'asc') {
              expect(cmp).toBeLessThanOrEqual(0);
            } else {
              expect(cmp).toBeGreaterThanOrEqual(0);
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('모든 정렬 가능 컬럼에 대해 정렬 후 배열 길이가 보존된다', () => {
    /**
     * **Validates: Requirements 5 인수조건 4**
     */
    fc.assert(
      fc.property(
        fc.array(judgedMaterialArb, { minLength: 0, maxLength: 20 }),
        sortColumnArb,
        directionArb,
        (materials, column, direction) => {
          const sortConfig: SortConfig = { column, direction };
          const sorted = sortMaterials(materials, sortConfig);
          expect(sorted.length).toBe(materials.length);
        },
      ),
      { numRuns: 100 },
    );
  });
});

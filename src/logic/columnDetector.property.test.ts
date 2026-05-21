import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { detectDateColumns } from './columnDetector';

/**
 * Property 1: 날짜 컬럼 인식 정확성
 * Validates: 요구사항 2 인수조건 4, 5
 *
 * For any 헤더 배열에서, detectDateColumns 함수가 반환하는 인덱스의 해당 헤더 값은
 * 반드시 (a) MM.DD 형식(정규식 ^\d{2}\.\d{2}$)과 일치하며,
 * (b) "이전" 또는 "이후" 키워드를 포함하지 않아야 한다.
 * 또한 이 두 조건을 모두 만족하는 모든 헤더의 인덱스가 반환되어야 한다.
 */
describe('Feature: purchase-order-auto-selection, Property 1: 날짜 컬럼 인식 정확성', () => {
  /** MM.DD 형식 정규식 */
  const DATE_REGEX = /^\d{2}\.\d{2}$/;

  /** MM.DD 형식 문자열 생성기 (00.00 ~ 99.99) */
  const mmddArb = fc
    .tuple(
      fc.integer({ min: 0, max: 99 }),
      fc.integer({ min: 0, max: 99 }),
    )
    .map(([m, d]) => `${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}`);

  /** 비날짜 문자열 생성기 (MM.DD 형식이 아닌 문자열) */
  const nonDateArb = fc
    .oneof(
      fc.constant('번호'),
      fc.constant('담당자명'),
      fc.constant('거래처명'),
      fc.constant('자재코드'),
      fc.constant('자재명'),
      fc.constant('현재고량'),
      fc.constant('색상▲'),
      fc.constant('규격여부'),
      fc.stringMatching(/^[a-zA-Z가-힣]{1,10}$/),
      fc.stringMatching(/^\d{1}\.\d{2}$/),   // 한 자리 월
      fc.stringMatching(/^\d{2}\.\d{1}$/),   // 한 자리 일
      fc.stringMatching(/^\d{3,}\.\d{2}$/),  // 세 자리 이상 월
    )
    .filter((s) => !DATE_REGEX.test(s.trim()));

  /** "이전"/"이후" 키워드 포함 문자열 생성기 */
  const keywordArb = fc.oneof(
    mmddArb.map((d) => `${d}이전`),
    mmddArb.map((d) => `${d}이후`),
    fc.constant('이전'),
    fc.constant('이후'),
    fc.constant('03.31이전'),
    fc.constant('04.30이후'),
  );

  /** 혼합 헤더 배열 생성기 */
  const headerArrayArb = fc.array(
    fc.oneof(
      { weight: 3, arbitrary: mmddArb },
      { weight: 3, arbitrary: nonDateArb },
      { weight: 2, arbitrary: keywordArb },
    ),
    { minLength: 0, maxLength: 50 },
  );

  it('반환된 모든 인덱스의 헤더는 MM.DD 형식이며 "이전"/"이후"를 포함하지 않는다 (soundness)', () => {
    /**
     * **Validates: Requirements 2 인수조건 4, 5**
     */
    fc.assert(
      fc.property(headerArrayArb, (headers) => {
        const result = detectDateColumns(headers);

        for (const idx of result) {
          const trimmed = headers[idx].trim();
          // (a) MM.DD 형식 매칭
          expect(DATE_REGEX.test(trimmed)).toBe(true);
          // (b) "이전"/"이후" 키워드 미포함
          expect(trimmed.includes('이전')).toBe(false);
          expect(trimmed.includes('이후')).toBe(false);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('MM.DD 형식이면서 "이전"/"이후"를 포함하지 않는 모든 헤더의 인덱스가 반환된다 (completeness)', () => {
    /**
     * **Validates: Requirements 2 인수조건 4, 5**
     */
    fc.assert(
      fc.property(headerArrayArb, (headers) => {
        const result = detectDateColumns(headers);
        const resultSet = new Set(result);

        for (let i = 0; i < headers.length; i++) {
          const h = headers[i];
          if (typeof h !== 'string') continue;
          const trimmed = h.trim();
          const isDateFormat = DATE_REGEX.test(trimmed);
          const hasKeyword = trimmed.includes('이전') || trimmed.includes('이후');

          if (isDateFormat && !hasKeyword) {
            expect(resultSet.has(i)).toBe(true);
          }
        }
      }),
      { numRuns: 100 },
    );
  });

  it('반환된 인덱스 집합은 조건을 만족하는 헤더 인덱스 집합과 정확히 일치한다 (bijectivity)', () => {
    /**
     * **Validates: Requirements 2 인수조건 4, 5**
     */
    fc.assert(
      fc.property(headerArrayArb, (headers) => {
        const result = detectDateColumns(headers);

        // 기대 인덱스 직접 계산
        const expected: number[] = [];
        for (let i = 0; i < headers.length; i++) {
          const h = headers[i];
          if (typeof h !== 'string') continue;
          const trimmed = h.trim();
          if (DATE_REGEX.test(trimmed) && !trimmed.includes('이전') && !trimmed.includes('이후')) {
            expected.push(i);
          }
        }

        expect(result).toEqual(expected);
      }),
      { numRuns: 100 },
    );
  });
});

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { toSafeNumber } from './numberUtils';

/**
 * Property 10: 빈 셀 처리 일관성
 * Validates: 요구사항 2 인수조건 6, 8
 *
 * For any 숫자 컬럼 값에서, null, undefined, 빈 문자열, 비숫자 문자열은
 * 모두 0으로 변환되어야 한다. 유효한 숫자 값은 원래 값을 유지해야 한다.
 */
describe('Feature: purchase-order-auto-selection, Property 10: 빈 셀 처리 일관성', () => {
  it('null, undefined, 빈 문자열은 항상 0을 반환한다', () => {
    /**
     * **Validates: Requirements 2 인수조건 6, 8**
     */
    const nullishValues = fc.constantFrom(null, undefined, '', '  ', '   ', '\t', '\n');

    fc.assert(
      fc.property(nullishValues, (value) => {
        expect(toSafeNumber(value)).toBe(0);
      }),
      { numRuns: 100 },
    );
  });

  it('비숫자 문자열은 항상 0을 반환한다', () => {
    /**
     * **Validates: Requirements 2 인수조건 6, 8**
     */
    const nonNumericString = fc.string({ minLength: 1 }).filter((s) => {
      const trimmed = s.trim();
      if (trimmed === '') return false;
      return !Number.isFinite(Number(trimmed));
    });

    fc.assert(
      fc.property(nonNumericString, (value) => {
        expect(toSafeNumber(value)).toBe(0);
      }),
      { numRuns: 100 },
    );
  });

  it('유효한 유한 숫자는 원래 값을 유지한다', () => {
    /**
     * **Validates: Requirements 2 인수조건 6, 8**
     */
    const finiteNumber = fc.double({ noNaN: true, noDefaultInfinity: true }).filter(Number.isFinite);

    fc.assert(
      fc.property(finiteNumber, (value) => {
        expect(toSafeNumber(value)).toBe(value);
      }),
      { numRuns: 100 },
    );
  });

  it('숫자 문자열은 올바른 숫자로 변환된다', () => {
    /**
     * **Validates: Requirements 2 인수조건 6, 8**
     */
    const finiteNumber = fc
      .double({ noNaN: true, noDefaultInfinity: true })
      .filter((v) => Number.isFinite(v) && !Object.is(v, -0));

    fc.assert(
      fc.property(finiteNumber, (value) => {
        const str = String(value);
        const result = toSafeNumber(str);
        expect(result).toBe(value);
      }),
      { numRuns: 100 },
    );
  });

  it('NaN과 Infinity는 0으로 변환된다', () => {
    /**
     * **Validates: Requirements 2 인수조건 6, 8**
     */
    const nonFiniteNumber = fc.constantFrom(NaN, Infinity, -Infinity);

    fc.assert(
      fc.property(nonFiniteNumber, (value) => {
        expect(toSafeNumber(value)).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});

import { isValidExcelExtension } from './numberUtils';

/**
 * Property 2: 잘못된 파일 확장자 거부
 * Validates: 요구사항 1 인수조건 2
 *
 * For any 파일명에서, 확장자가 .xls 또는 .xlsx가 아닌 경우 파일 유효성 검사 함수는
 * 반드시 거부(false)를 반환해야 하며, .xls 또는 .xlsx인 경우 반드시 허용(true)을 반환해야 한다.
 */
describe('Feature: purchase-order-auto-selection, Property 2: 잘못된 파일 확장자 거부', () => {
  it('.xls 또는 .xlsx 확장자(대소문자 무관)는 항상 true를 반환한다', () => {
    /**
     * **Validates: Requirements 1.2**
     */
    const baseName = fc.stringMatching(/^[a-zA-Z0-9가-힣_\- ]{1,50}$/);
    const xlsExtension = fc.constantFrom('.xls', '.xlsx', '.XLS', '.XLSX', '.Xls', '.Xlsx', '.XLs', '.xLsx');

    fc.assert(
      fc.property(baseName, xlsExtension, (name, ext) => {
        const filename = name + ext;
        expect(isValidExcelExtension(filename)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it('.xls 또는 .xlsx가 아닌 확장자는 항상 false를 반환한다', () => {
    /**
     * **Validates: Requirements 1.2**
     */
    const baseName = fc.stringMatching(/^[a-zA-Z0-9가-힣_\- ]{1,50}$/);
    const invalidExtension = fc
      .stringMatching(/^\.[a-zA-Z0-9]{1,10}$/)
      .filter((ext) => {
        const lower = ext.toLowerCase();
        return lower !== '.xls' && lower !== '.xlsx';
      });

    fc.assert(
      fc.property(baseName, invalidExtension, (name, ext) => {
        const filename = name + ext;
        expect(isValidExcelExtension(filename)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it('확장자가 없는 파일명은 항상 false를 반환한다', () => {
    /**
     * **Validates: Requirements 1.2**
     */
    const noExtName = fc.stringMatching(/^[a-zA-Z0-9가-힣_\-]{1,50}$/).filter((s) => !s.includes('.'));

    fc.assert(
      fc.property(noExtName, (filename) => {
        expect(isValidExcelExtension(filename)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });
});

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { judgeOrderNeed } from './orderJudgementEngine';
import type { ParsedMaterial } from '../types';

/**
 * 속성 테스트용 기준 날짜: 작년도 12월 31일
 * 모든 MM.DD 날짜 (01.01~12.31)가 today 이후가 되어 계산 대상이 된다.
 */
const PAST_TODAY = new Date(2025, 11, 31); // 2025-12-31

/**
 * 테스트용 ParsedMaterial 생성 헬퍼
 * 날짜별청구량을 오버라이드할 수 있다.
 */
function makeMaterial(
  날짜별청구량: Record<string, number>,
  overrides: Partial<ParsedMaterial> = {},
): ParsedMaterial {
  return {
    번호: 1,
    담당자명: '홍길동',
    거래처명: '테스트거래처',
    자재코드: 'MAT-001',
    색상: '',
    자재명: '테스트자재',
    규격여부: '',
    현재고량: 1000,
    최소재고: 100,
    총발주량: 0,
    날짜별청구량,
    발주방침: '',
    최소발주량: 0,
    리드타임: 0,
    발주단위: 0,
    ...overrides,
  };
}

/**
 * MM.DD 형식의 날짜 키를 생성하는 arbitrary
 */
const dateKeyArb = fc
  .tuple(
    fc.integer({ min: 1, max: 12 }),
    fc.integer({ min: 1, max: 31 }),
  )
  .map(([m, d]) => `${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}`);

/**
 * 날짜별청구량 Record를 생성하는 arbitrary
 * 0~30개의 날짜 키에 각각 0 이상의 정수 값을 생성한다.
 */
const dateQuantityRecordArb = fc
  .array(
    fc.tuple(dateKeyArb, fc.integer({ min: 0, max: 10000 })),
    { minLength: 0, maxLength: 30 },
  )
  .map((entries) => Object.fromEntries(entries));

/**
 * Property 3: 청구량 합계 계산 정확성
 * Validates: 요구사항 3 인수조건 1
 *
 * For any 자재 데이터와 날짜 컬럼 인덱스 목록에서, 계산된 자재청구량합계는
 * 해당 인덱스 위치의 셀 값(null/빈 값은 0으로 처리)을 모두 더한 값과 동일해야 한다.
 */
describe('Feature: purchase-order-auto-selection, Property 3: 청구량 합계 계산 정확성', () => {
  it('자재청구량합계는 날짜별청구량의 모든 값의 합과 동일해야 한다', () => {
    /**
     * **Validates: Requirements 3 인수조건 1**
     */
    fc.assert(
      fc.property(dateQuantityRecordArb, (날짜별청구량) => {
        const material = makeMaterial(날짜별청구량);
        const [result] = judgeOrderNeed([material], PAST_TODAY);

        const expectedSum = Object.values(날짜별청구량).reduce(
          (sum, v) => sum + v,
          0,
        );

        expect(result.자재청구량합계).toBe(expectedSum);
      }),
      { numRuns: 100 },
    );
  });

  it('여러 자재의 자재청구량합계는 각각 독립적으로 올바르게 계산된다', () => {
    /**
     * **Validates: Requirements 3 인수조건 1**
     */
    const materialsArb = fc
      .array(dateQuantityRecordArb, { minLength: 1, maxLength: 10 })
      .map((records) => records.map((rec) => makeMaterial(rec)));

    fc.assert(
      fc.property(materialsArb, (materials) => {
        const results = judgeOrderNeed(materials, PAST_TODAY);

        for (let i = 0; i < materials.length; i++) {
          const expectedSum = Object.values(materials[i].날짜별청구량).reduce(
            (sum, v) => sum + v,
            0,
          );
          expect(results[i].자재청구량합계).toBe(expectedSum);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('날짜별청구량이 빈 객체이면 자재청구량합계는 0이다', () => {
    /**
     * **Validates: Requirements 3 인수조건 1**
     */
    fc.assert(
      fc.property(fc.constant({}), (날짜별청구량) => {
        const material = makeMaterial(날짜별청구량);
        const [result] = judgeOrderNeed([material], PAST_TODAY);

        expect(result.자재청구량합계).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});

/**
 * Property 5: 예상가용재고 계산 정확성
 * Validates: 요구사항 3 인수조건 3, 5
 *
 * For any 자재에서, 예상가용재고는 반드시 `현재고량 + 총발주량 - 자재청구량합계`와 동일해야 하며,
 * 현재고량/총발주량이 빈 값인 경우 0으로 처리되어야 한다.
 */
describe('Feature: purchase-order-auto-selection, Property 5: 예상가용재고 계산 정확성', () => {
  it('예상가용재고 === 현재고량 + 총발주량 - 자재청구량합계', () => {
    /**
     * **Validates: Requirements 3 인수조건 3, 5**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),   // 현재고량
        fc.integer({ min: 0, max: 100000 }),   // 총발주량
        dateQuantityRecordArb,                  // 날짜별청구량
        (현재고량, 총발주량, 날짜별청구량) => {
          const material = makeMaterial(날짜별청구량, { 현재고량, 총발주량 });
          const [result] = judgeOrderNeed([material], PAST_TODAY);

          const 자재청구량합계 = Object.values(날짜별청구량).reduce(
            (sum, v) => sum + v,
            0,
          );
          const expected = 현재고량 + 총발주량 - 자재청구량합계;

          expect(result.예상가용재고).toBe(expected);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('현재고량/총발주량이 0(빈값 처리)일 때도 예상가용재고는 올바르게 계산된다', () => {
    /**
     * **Validates: Requirements 3 인수조건 3, 5**
     */
    fc.assert(
      fc.property(
        fc.constantFrom(0, 0),  // 현재고량 = 0 (빈값은 0 처리)
        fc.constantFrom(0, 0),  // 총발주량 = 0 (빈값은 0 처리)
        dateQuantityRecordArb,
        (현재고량, 총발주량, 날짜별청구량) => {
          const material = makeMaterial(날짜별청구량, { 현재고량, 총발주량 });
          const [result] = judgeOrderNeed([material], PAST_TODAY);

          const 자재청구량합계 = Object.values(날짜별청구량).reduce(
            (sum, v) => sum + v,
            0,
          );
          const expected = 현재고량 + 총발주량 - 자재청구량합계;

          expect(result.예상가용재고).toBe(expected);
        },
      ),
      { numRuns: 100 },
    );
  });
});

/**
 * Property 6: 안전재고비율 계산 정확성
 * Validates: 요구사항 3 인수조건 3, 7
 *
 * For any 자재에서, 최소재고 > 0이면 안전재고비율은
 * `(현재고량 + 총발주량 - 자재청구량합계) / 최소재고 × 100`과 동일해야 하며,
 * 최소재고 == 0이면 안전재고비율은 null이어야 한다.
 */
describe('Feature: purchase-order-auto-selection, Property 6: 안전재고비율 계산 정확성', () => {
  it('최소재고 > 0일 때 안전재고비율 === (현재고량 + 총발주량 - 자재청구량합계) / 최소재고 × 100', () => {
    /**
     * **Validates: Requirements 3 인수조건 3, 7**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),   // 현재고량
        fc.integer({ min: 0, max: 100000 }),   // 총발주량
        fc.integer({ min: 1, max: 100000 }),   // 최소재고 (> 0)
        dateQuantityRecordArb,                  // 날짜별청구량
        (현재고량, 총발주량, 최소재고, 날짜별청구량) => {
          const material = makeMaterial(날짜별청구량, { 현재고량, 총발주량, 최소재고 });
          const [result] = judgeOrderNeed([material], PAST_TODAY);

          const 자재청구량합계 = Object.values(날짜별청구량).reduce(
            (sum, v) => sum + v,
            0,
          );
          const expected = ((현재고량 + 총발주량 - 자재청구량합계) / 최소재고) * 100;

          expect(result.안전재고비율).toBeCloseTo(expected, 10);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('최소재고 === 0일 때 안전재고비율 === null', () => {
    /**
     * **Validates: Requirements 3 인수조건 3, 7**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),   // 현재고량
        fc.integer({ min: 0, max: 100000 }),   // 총발주량
        dateQuantityRecordArb,                  // 날짜별청구량
        (현재고량, 총발주량, 날짜별청구량) => {
          const material = makeMaterial(날짜별청구량, { 현재고량, 총발주량, 최소재고: 0 });
          const [result] = judgeOrderNeed([material], PAST_TODAY);

          expect(result.안전재고비율).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });
});

/**
 * Property 4: 발주 판별 규칙 정확성
 * Validates: 요구사항 3 인수조건 2, 3, 4, 5, 6, 7
 *
 * For any (자재청구량합계, 현재고량, 총발주량, 최소재고) 조합에서:
 * - 자재청구량합계 < 1이면 발주대상여부는 false
 * - 자재청구량합계 >= 1이고 최소재고 > 0일 때: (현재고량 + 총발주량 - 자재청구량합계) / 최소재고 < 1.0 이면 발주사유에 "안전재고 미달" 포함
 * - 자재청구량합계 >= 1일 때: (현재고량 + 총발주량 - 자재청구량합계) < 10 이면 발주사유에 "예상가용재고 부족" 포함
 * - 최소재고 == 0이면 안전재고비율 조건 미적용
 * - 발주대상여부는 발주사유가 1개 이상일 때 true
 */
describe('Feature: purchase-order-auto-selection, Property 4: 발주 판별 규칙 정확성', () => {
  it('자재청구량합계 < 1이면 발주대상여부는 false이다', () => {
    /**
     * **Validates: Requirements 3 인수조건 2**
     */
    // 날짜별청구량이 빈 객체(합계 0)인 경우를 생성
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),   // 현재고량
        fc.integer({ min: 0, max: 100000 }),   // 총발주량
        fc.integer({ min: 0, max: 100000 }),   // 최소재고
        (현재고량, 총발주량, 최소재고) => {
          // 빈 날짜별청구량 => 자재청구량합계 = 0 (< 1)
          const material = makeMaterial({}, { 현재고량, 총발주량, 최소재고 });
          const [result] = judgeOrderNeed([material], PAST_TODAY);

          expect(result.자재청구량합계).toBe(0);
          expect(result.발주대상여부).toBe(false);
          expect(result.발주사유).toEqual([]);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('자재청구량합계 >= 1이고 최소재고 > 0일 때 안전재고비율 < 100%이면 "안전재고 미달" 사유 포함', () => {
    /**
     * **Validates: Requirements 3 인수조건 4, 6**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),   // 현재고량
        fc.integer({ min: 0, max: 100000 }),   // 총발주량
        fc.integer({ min: 1, max: 100000 }),   // 최소재고 (> 0)
        dateQuantityRecordArb,                  // 날짜별청구량
        (현재고량, 총발주량, 최소재고, 날짜별청구량) => {
          const material = makeMaterial(날짜별청구량, { 현재고량, 총발주량, 최소재고 });
          const [result] = judgeOrderNeed([material], PAST_TODAY);

          const 자재청구량합계 = Object.values(날짜별청구량).reduce((s, v) => s + v, 0);

          if (자재청구량합계 < 1) return; // 이 케이스는 다른 테스트에서 검증

          const 예상가용재고 = 현재고량 + 총발주량 - 자재청구량합계;
          const 안전재고비율 = 예상가용재고 / 최소재고;

          if (안전재고비율 < 1.0) {
            expect(result.발주사유).toContain('안전재고 미달');
          } else {
            expect(result.발주사유).not.toContain('안전재고 미달');
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('자재청구량합계 >= 1일 때 예상가용재고 < 10이면 "예상가용재고 부족" 사유 포함', () => {
    /**
     * **Validates: Requirements 3 인수조건 3, 5**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),   // 현재고량
        fc.integer({ min: 0, max: 100000 }),   // 총발주량
        fc.integer({ min: 0, max: 100000 }),   // 최소재고
        dateQuantityRecordArb,                  // 날짜별청구량
        (현재고량, 총발주량, 최소재고, 날짜별청구량) => {
          const material = makeMaterial(날짜별청구량, { 현재고량, 총발주량, 최소재고 });
          const [result] = judgeOrderNeed([material], PAST_TODAY);

          const 자재청구량합계 = Object.values(날짜별청구량).reduce((s, v) => s + v, 0);

          if (자재청구량합계 < 1) return;

          const 예상가용재고 = 현재고량 + 총발주량 - 자재청구량합계;

          if (예상가용재고 < 10) {
            expect(result.발주사유).toContain('예상가용재고 부족');
          } else {
            expect(result.발주사유).not.toContain('예상가용재고 부족');
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('최소재고 === 0이면 "안전재고 미달" 사유가 부여되지 않는다', () => {
    /**
     * **Validates: Requirements 3 인수조건 7**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),   // 현재고량
        fc.integer({ min: 0, max: 100000 }),   // 총발주량
        dateQuantityRecordArb,                  // 날짜별청구량
        (현재고량, 총발주량, 날짜별청구량) => {
          const material = makeMaterial(날짜별청구량, { 현재고량, 총발주량, 최소재고: 0 });
          const [result] = judgeOrderNeed([material], PAST_TODAY);

          // 최소재고 0이면 안전재고비율 조건 미적용 => "안전재고 미달" 없음
          expect(result.발주사유).not.toContain('안전재고 미달');
        },
      ),
      { numRuns: 100 },
    );
  });

  it('발주대상여부는 발주사유가 1개 이상일 때 true, 0개일 때 false이다', () => {
    /**
     * **Validates: Requirements 3 인수조건 2, 3, 4, 5, 6, 7**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),   // 현재고량
        fc.integer({ min: 0, max: 100000 }),   // 총발주량
        fc.integer({ min: 0, max: 100000 }),   // 최소재고
        dateQuantityRecordArb,                  // 날짜별청구량
        (현재고량, 총발주량, 최소재고, 날짜별청구량) => {
          const material = makeMaterial(날짜별청구량, { 현재고량, 총발주량, 최소재고 });
          const [result] = judgeOrderNeed([material], PAST_TODAY);

          if (result.발주사유.length >= 1) {
            expect(result.발주대상여부).toBe(true);
          } else {
            expect(result.발주대상여부).toBe(false);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

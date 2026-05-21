import { describe, it, expect } from 'vitest';
import { populateDateQuantities, judgeOrderNeed } from './orderJudgementEngine';
import type { ParsedExcelData, ParsedMaterial } from '../types';

/** 기본 ParsedMaterial 생성 헬퍼 */
function makeMaterial(overrides: Partial<ParsedMaterial> = {}): ParsedMaterial {
  return {
    번호: 1,
    담당자명: '홍길동',
    거래처명: '테스트거래처',
    자재코드: 'MAT-001',
    색상: '',
    자재명: '테스트자재',
    규격여부: '',
    현재고량: 100,
    최소재고: 50,
    총발주량: 0,
    날짜별청구량: {},
    발주방침: '',
    최소발주량: 0,
    리드타임: 0,
    발주단위: 0,
    ...overrides,
  };
}

/** 테스트용 기준 날짜: 3월 30일 (03.31 이후 날짜가 모두 합산 대상) */
const TEST_TODAY = new Date(2026, 2, 30); // 2026-03-30

describe('populateDateQuantities', () => {
  it('날짜 컬럼 인덱스에 해당하는 셀 값을 날짜별청구량에 채운다', () => {
    const data: ParsedExcelData = {
      headers: ['번호', '자재코드', '03.31', '04.01', '04.02'],
      rows: [[1, 'MAT-001', 10, 20, 30]],
    };
    const materials = [makeMaterial()];
    const dateColumnIndices = [2, 3, 4];

    const result = populateDateQuantities(materials, data, dateColumnIndices);

    expect(result[0].날짜별청구량).toEqual({
      '03.31': 10,
      '04.01': 20,
      '04.02': 30,
    });
  });

  it('빈 셀/null 값은 0으로 처리한다', () => {
    const data: ParsedExcelData = {
      headers: ['번호', '03.31', '04.01'],
      rows: [[1, null, '']],
    };
    const materials = [makeMaterial()];
    const dateColumnIndices = [1, 2];

    const result = populateDateQuantities(materials, data, dateColumnIndices);

    expect(result[0].날짜별청구량).toEqual({
      '03.31': 0,
      '04.01': 0,
    });
  });

  it('원본 materials 배열을 변경하지 않는다', () => {
    const data: ParsedExcelData = {
      headers: ['번호', '03.31'],
      rows: [[1, 5]],
    };
    const materials = [makeMaterial()];
    const dateColumnIndices = [1];

    const result = populateDateQuantities(materials, data, dateColumnIndices);

    expect(materials[0].날짜별청구량).toEqual({});
    expect(result[0].날짜별청구량).toEqual({ '03.31': 5 });
  });
});

describe('judgeOrderNeed', () => {
  it('d+1일부터의 날짜별청구량만 합산한다', () => {
    // today = 03.30 → 03.31, 04.01, 04.02 모두 합산 대상
    const materials = [
      makeMaterial({
        날짜별청구량: { '03.31': 10, '04.01': 20, '04.02': 30 },
      }),
    ];

    const result = judgeOrderNeed(materials, TEST_TODAY);
    expect(result[0].자재청구량합계).toBe(60);
  });

  it('오늘 날짜의 청구량은 합산에서 제외한다', () => {
    // today = 03.31 → 03.31은 제외, 04.01만 합산
    const today0331 = new Date(2026, 2, 31);
    const materials = [
      makeMaterial({
        날짜별청구량: { '03.31': 10, '04.01': 20, '04.02': 30 },
      }),
    ];

    const result = judgeOrderNeed(materials, today0331);
    expect(result[0].자재청구량합계).toBe(50); // 20 + 30
  });

  it('예상가용재고 = 현재고량 + 총발주량 - 자재청구량합계', () => {
    const materials = [
      makeMaterial({
        현재고량: 100,
        총발주량: 50,
        날짜별청구량: { '03.31': 30 },
      }),
    ];

    const result = judgeOrderNeed(materials, TEST_TODAY);
    // 100 + 50 - 30 = 120
    expect(result[0].예상가용재고).toBe(120);
  });

  it('안전재고비율 = (현재고량 + 총발주량 - 자재청구량합계) / 최소재고 × 100', () => {
    const materials = [
      makeMaterial({
        현재고량: 100,
        총발주량: 0,
        최소재고: 200,
        날짜별청구량: { '03.31': 50 },
      }),
    ];

    const result = judgeOrderNeed(materials, TEST_TODAY);
    // (100 + 0 - 50) / 200 * 100 = 25
    expect(result[0].안전재고비율).toBe(25);
  });

  it('최소재고가 0이면 안전재고비율은 null', () => {
    const materials = [
      makeMaterial({
        최소재고: 0,
        날짜별청구량: { '03.31': 10 },
      }),
    ];

    const result = judgeOrderNeed(materials, TEST_TODAY);
    expect(result[0].안전재고비율).toBeNull();
  });

  it('자재청구량합계 < 1이면 발주대상여부 false', () => {
    const materials = [
      makeMaterial({
        현재고량: 5,
        최소재고: 100,
        총발주량: 0,
        날짜별청구량: { '03.31': 0.5 },
      }),
    ];

    const result = judgeOrderNeed(materials, TEST_TODAY);
    expect(result[0].발주대상여부).toBe(false);
    expect(result[0].발주사유).toEqual([]);
  });

  it('날짜별청구량이 비어있으면 자재청구량합계 0, 발주대상 아님', () => {
    const materials = [makeMaterial({ 날짜별청구량: {} })];

    const result = judgeOrderNeed(materials, TEST_TODAY);
    expect(result[0].자재청구량합계).toBe(0);
    expect(result[0].발주대상여부).toBe(false);
  });

  it('안전재고 미달 시 발주사유에 "안전재고 미달" 포함', () => {
    const materials = [
      makeMaterial({
        현재고량: 10,
        총발주량: 0,
        최소재고: 50,
        날짜별청구량: { '03.31': 40, '04.01': 40 },
      }),
    ];

    const result = judgeOrderNeed(materials, TEST_TODAY);
    expect(result[0].발주사유).toContain('안전재고 미달');
    expect(result[0].발주대상여부).toBe(true);
  });

  it('예상가용재고 < 10이면 발주사유에 "예상가용재고 부족" 포함', () => {
    const materials = [
      makeMaterial({
        현재고량: 100,
        총발주량: 0,
        최소재고: 1000,
        날짜별청구량: { '03.31': 95 },
      }),
    ];

    const result = judgeOrderNeed(materials, TEST_TODAY);
    expect(result[0].발주사유).toContain('예상가용재고 부족');
  });

  it('복수 발주사유 동시 부여 가능', () => {
    const materials = [
      makeMaterial({
        현재고량: 5,
        총발주량: 0,
        최소재고: 50,
        날짜별청구량: { '03.31': 10 },
      }),
    ];

    const result = judgeOrderNeed(materials, TEST_TODAY);
    expect(result[0].발주사유).toContain('안전재고 미달');
    expect(result[0].발주사유).toContain('예상가용재고 부족');
    expect(result[0].발주대상여부).toBe(true);
  });

  it('최소재고 0일 때 안전재고비율 조건 미적용, 예상가용재고 조건만 판별', () => {
    const materials = [
      makeMaterial({
        현재고량: 100,
        총발주량: 0,
        최소재고: 0,
        날짜별청구량: { '03.31': 95 },
      }),
    ];

    const result = judgeOrderNeed(materials, TEST_TODAY);
    expect(result[0].안전재고비율).toBeNull();
    expect(result[0].발주사유).not.toContain('안전재고 미달');
    expect(result[0].발주사유).toContain('예상가용재고 부족');
    expect(result[0].발주대상여부).toBe(true);
  });

  it('최소재고 0이고 예상가용재고 >= 10이면 발주대상 아님', () => {
    const materials = [
      makeMaterial({
        현재고량: 100,
        총발주량: 0,
        최소재고: 0,
        날짜별청구량: { '03.31': 5 },
      }),
    ];

    const result = judgeOrderNeed(materials, TEST_TODAY);
    expect(result[0].발주대상여부).toBe(false);
    expect(result[0].발주사유).toEqual([]);
  });

  it('안전재고비율 >= 100%이고 예상가용재고 >= 10이면 발주대상 아님', () => {
    const materials = [
      makeMaterial({
        현재고량: 100,
        총발주량: 50,
        최소재고: 50,
        날짜별청구량: { '03.31': 10 },
      }),
    ];

    const result = judgeOrderNeed(materials, TEST_TODAY);
    expect(result[0].발주대상여부).toBe(false);
    expect(result[0].발주사유).toEqual([]);
  });
});

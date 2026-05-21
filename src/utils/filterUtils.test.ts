import { describe, it, expect } from 'vitest';
import { filterMaterials, sortMaterials } from './filterUtils';
import type { JudgedMaterial, FilterState, SortConfig } from '../types';

function makeMaterial(overrides: Partial<JudgedMaterial> = {}): JudgedMaterial {
  return {
    번호: 1,
    담당자명: '홍길동',
    거래처명: '(주)테스트',
    자재코드: 'MAT-001',
    색상: '흰색',
    자재명: '테스트 자재',
    규격여부: 'Y',
    현재고량: 100,
    최소재고: 50,
    총발주량: 0,
    날짜별청구량: {},
    발주방침: '',
    최소발주량: 10,
    리드타임: 3,
    발주단위: 5,
    자재청구량합계: 80,
    예상가용재고: 20,
    안전재고비율: 40,
    발주대상여부: true,
    발주사유: ['안전재고 미달'],
    ...overrides,
  };
}

const emptyFilters: FilterState = { 담당자명: null, 거래처명: null, 발주사유: null };

describe('filterMaterials', () => {
  const materials: JudgedMaterial[] = [
    makeMaterial({ 번호: 1, 자재코드: 'MAT-001', 자재명: '알루미늄 판재', 담당자명: '김철수', 거래처명: 'A사', 발주사유: ['안전재고 미달'] }),
    makeMaterial({ 번호: 2, 자재코드: 'MAT-002', 자재명: '스테인리스 봉재', 담당자명: '이영희', 거래처명: 'B사', 발주사유: ['예상가용재고 부족'] }),
    makeMaterial({ 번호: 3, 자재코드: 'PLT-010', 자재명: '알루미늄 코일', 담당자명: '김철수', 거래처명: 'A사', 발주사유: ['안전재고 미달', '예상가용재고 부족'] }),
  ];

  it('빈 검색어와 빈 필터는 모든 자재를 반환한다', () => {
    const result = filterMaterials(materials, '', emptyFilters);
    expect(result).toHaveLength(3);
  });

  it('자재코드로 검색한다', () => {
    const result = filterMaterials(materials, 'PLT', emptyFilters);
    expect(result).toHaveLength(1);
    expect(result[0].자재코드).toBe('PLT-010');
  });

  it('자재명으로 검색한다', () => {
    const result = filterMaterials(materials, '알루미늄', emptyFilters);
    expect(result).toHaveLength(2);
  });

  it('검색은 대소문자를 무시한다', () => {
    const mats = [makeMaterial({ 자재코드: 'mat-ABC', 자재명: 'Test Material' })];
    const result = filterMaterials(mats, 'MAT-ABC', emptyFilters);
    expect(result).toHaveLength(1);
  });

  it('담당자명으로 필터링한다', () => {
    const result = filterMaterials(materials, '', { ...emptyFilters, 담당자명: '김철수' });
    expect(result).toHaveLength(2);
    expect(result.every((m) => m.담당자명 === '김철수')).toBe(true);
  });

  it('거래처명으로 필터링한다', () => {
    const result = filterMaterials(materials, '', { ...emptyFilters, 거래처명: 'B사' });
    expect(result).toHaveLength(1);
    expect(result[0].거래처명).toBe('B사');
  });

  it('발주사유로 필터링한다', () => {
    const result = filterMaterials(materials, '', { ...emptyFilters, 발주사유: '예상가용재고 부족' });
    expect(result).toHaveLength(2);
  });

  it('검색어와 필터를 AND 조합한다', () => {
    const result = filterMaterials(materials, '알루미늄', { 담당자명: '김철수', 거래처명: null, 발주사유: null });
    expect(result).toHaveLength(2);
    expect(result.every((m) => m.담당자명 === '김철수')).toBe(true);
  });

  it('일치하는 자재가 없으면 빈 배열을 반환한다', () => {
    const result = filterMaterials(materials, '존재하지않는자재', emptyFilters);
    expect(result).toHaveLength(0);
  });
});

describe('sortMaterials', () => {
  const materials: JudgedMaterial[] = [
    makeMaterial({ 번호: 3, 자재코드: 'C-001', 현재고량: 50 }),
    makeMaterial({ 번호: 1, 자재코드: 'A-001', 현재고량: 200 }),
    makeMaterial({ 번호: 2, 자재코드: 'B-001', 현재고량: 100 }),
  ];

  it('숫자 컬럼을 오름차순으로 정렬한다', () => {
    const config: SortConfig = { column: '번호', direction: 'asc' };
    const result = sortMaterials(materials, config);
    expect(result.map((m) => m.번호)).toEqual([1, 2, 3]);
  });

  it('숫자 컬럼을 내림차순으로 정렬한다', () => {
    const config: SortConfig = { column: '현재고량', direction: 'desc' };
    const result = sortMaterials(materials, config);
    expect(result.map((m) => m.현재고량)).toEqual([200, 100, 50]);
  });

  it('문자열 컬럼을 오름차순으로 정렬한다', () => {
    const config: SortConfig = { column: '자재코드', direction: 'asc' };
    const result = sortMaterials(materials, config);
    expect(result.map((m) => m.자재코드)).toEqual(['A-001', 'B-001', 'C-001']);
  });

  it('문자열 컬럼을 내림차순으로 정렬한다', () => {
    const config: SortConfig = { column: '자재코드', direction: 'desc' };
    const result = sortMaterials(materials, config);
    expect(result.map((m) => m.자재코드)).toEqual(['C-001', 'B-001', 'A-001']);
  });

  it('원본 배열을 변경하지 않는다', () => {
    const original = [...materials];
    const config: SortConfig = { column: '번호', direction: 'asc' };
    sortMaterials(materials, config);
    expect(materials).toEqual(original);
  });

  it('빈 배열을 정렬하면 빈 배열을 반환한다', () => {
    const config: SortConfig = { column: '번호', direction: 'asc' };
    const result = sortMaterials([], config);
    expect(result).toEqual([]);
  });
});

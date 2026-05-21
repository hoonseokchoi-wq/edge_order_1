import { describe, it, expect } from 'vitest';
import { detectDateColumns } from './columnDetector';

describe('detectDateColumns', () => {
  it('MM.DD 형식 헤더의 인덱스를 반환', () => {
    const headers = ['번호', '담당자명', '03.31', '04.01', '자재명'];
    expect(detectDateColumns(headers)).toEqual([2, 3]);
  });

  it('"이전" 키워드 포함 컬럼 제외', () => {
    const headers = ['03.31', '이전', '04.01', '03.31이전'];
    expect(detectDateColumns(headers)).toEqual([0, 2]);
  });

  it('"이후" 키워드 포함 컬럼 제외', () => {
    const headers = ['03.31', '이후', '04.01', '04.30이후'];
    expect(detectDateColumns(headers)).toEqual([0, 2]);
  });

  it('MM.DD 형식이 아닌 헤더 무시', () => {
    const headers = ['번호', '자재코드', '3.31', '4.1', '13.01', '04.1', '04.01'];
    // '3.31' → 한 자리 월, '4.1' → 한 자리 월/일, '13.01' → 유효하지만 형식은 맞음, '04.1' → 한 자리 일
    expect(detectDateColumns(headers)).toEqual([4, 6]);
  });

  it('빈 헤더 배열 처리', () => {
    expect(detectDateColumns([])).toEqual([]);
  });

  it('날짜 컬럼이 없는 경우 빈 배열 반환', () => {
    const headers = ['번호', '담당자명', '거래처명', '자재코드'];
    expect(detectDateColumns(headers)).toEqual([]);
  });

  it('공백이 포함된 헤더도 trim 후 매칭', () => {
    const headers = [' 03.31 ', '04.01', ' 이전 '];
    expect(detectDateColumns(headers)).toEqual([0, 1]);
  });

  it('"이전"/"이후"가 MM.DD와 결합된 컬럼 제외', () => {
    const headers = ['03.31이전', '04.01', '04.30이후', '03.31', '이전03.31'];
    // '03.31이전' → MM.DD 형식이 아님 (이전 키워드 포함 + 정규식 불일치)
    // '04.30이후' → MM.DD 형식이 아님 (이후 키워드 포함 + 정규식 불일치)
    // '이전03.31' → 이전 키워드 포함이므로 제외
    expect(detectDateColumns(headers)).toEqual([1, 3]);
  });

  it('샘플 데이터와 유사한 헤더 처리', () => {
    // 실제 엑셀 파일에서 나올 수 있는 헤더 패턴
    const headers = [
      '번호', '0', '담당자명', '거래처명', '자재코드', '색상▲', '자재명',
      '규격1', '규격2', '규격3', '규격여부', '현재고량', '최소재고', '총발주량',
      '03.31', '04.01', '04.02', '04.03', '04.30',
      '발주방침',
    ];
    expect(detectDateColumns(headers)).toEqual([14, 15, 16, 17, 18]);
  });
});

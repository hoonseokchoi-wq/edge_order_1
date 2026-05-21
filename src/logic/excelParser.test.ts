import { describe, it, expect } from 'vitest';
import { parseExcelFile, parseMaterials } from './excelParser';
import * as XLSX from 'xlsx';

/**
 * File 객체를 생성하는 헬퍼: SheetJS 워크북을 ArrayBuffer로 변환하여 File로 래핑
 */
function createExcelFile(
  headers: string[],
  rows: (string | number | null)[][],
  filename = 'test.xlsx',
): File {
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new File([buf], filename, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

describe('parseExcelFile', () => {
  it('첫 번째 시트의 헤더와 데이터 행을 반환한다', async () => {
    const headers = ['번호', '담당자명', '거래처명', '자재코드', '자재명', '현재고량', '최소재고'];
    const rows = [
      [1, '홍길동', 'A사', 'MAT001', '자재A', 100, 50],
      [2, '김철수', 'B사', 'MAT002', '자재B', 200, 80],
    ];
    const file = createExcelFile(headers, rows);

    const result = await parseExcelFile(file);

    expect(result.headers).toEqual(headers);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0][0]).toBe(1);
    expect(result.rows[0][1]).toBe('홍길동');
  });

  it('필수 컬럼이 누락되면 오류를 발생시킨다', async () => {
    const headers = ['번호', '담당자명', '거래처명'];
    const rows = [[1, '홍길동', 'A사']];
    const file = createExcelFile(headers, rows);

    await expect(parseExcelFile(file)).rejects.toThrow('필수 컬럼이 누락되었습니다');
  });

  it('누락된 필수 컬럼명을 오류 메시지에 포함한다', async () => {
    // 자재코드, 현재고량 누락
    const headers = ['번호', '담당자명', '거래처명', '자재명', '최소재고'];
    const rows = [[1, '홍길동', 'A사', '자재A', 50]];
    const file = createExcelFile(headers, rows);

    await expect(parseExcelFile(file)).rejects.toThrow('자재코드');
    await expect(parseExcelFile(file)).rejects.toThrow('현재고량');
  });

  it('날짜 컬럼(MM.DD)이 포함된 데이터를 올바르게 파싱한다', async () => {
    const headers = [
      '번호', '담당자명', '거래처명', '자재코드', '자재명',
      '현재고량', '최소재고', '총발주량', '03.31', '04.01', '04.02',
    ];
    const rows = [
      [1, '홍길동', 'A사', 'MAT001', '자재A', 100, 50, 30, 10, 20, 0],
    ];
    const file = createExcelFile(headers, rows);

    const result = await parseExcelFile(file);

    expect(result.headers).toContain('03.31');
    expect(result.headers).toContain('04.01');
    expect(result.headers).toContain('04.02');
    expect(result.rows[0][8]).toBe(10);  // 03.31
    expect(result.rows[0][9]).toBe(20);  // 04.01
    expect(result.rows[0][10]).toBe(0);  // 04.02
  });

  it('숫자 컬럼의 빈 셀은 0으로 처리한다', async () => {
    const headers = ['번호', '담당자명', '거래처명', '자재코드', '자재명', '현재고량', '최소재고'];
    const rows = [[1, '홍길동', 'A사', 'MAT001', '자재A', null, '']];
    const file = createExcelFile(headers, rows);

    const result = await parseExcelFile(file);

    // 현재고량(index 5)과 최소재고(index 6)는 숫자 컬럼이므로 0으로 처리
    expect(result.rows[0][5]).toBe(0);
    expect(result.rows[0][6]).toBe(0);
  });

  it('빈 시트는 오류를 발생시킨다', async () => {
    const ws = XLSX.utils.aoa_to_sheet([]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    const file = new File([buf], 'empty.xlsx');

    await expect(parseExcelFile(file)).rejects.toThrow('데이터가 없습니다');
  });

  it('숫자 컬럼의 비숫자 문자열은 0으로 처리한다', async () => {
    const headers = ['번호', '담당자명', '거래처명', '자재코드', '자재명', '현재고량', '최소재고'];
    const rows = [[1, '홍길동', 'A사', 'MAT001', '자재A', 'abc', 'xyz']];
    const file = createExcelFile(headers, rows);

    const result = await parseExcelFile(file);

    expect(result.rows[0][5]).toBe(0);
    expect(result.rows[0][6]).toBe(0);
  });
});

describe('parseMaterials', () => {
  it('ParsedExcelData를 ParsedMaterial 배열로 변환한다', () => {
    const data = {
      headers: [
        '번호', '담당자명', '거래처명', '자재코드', '색상▲', '자재명',
        '규격여부', '현재고량', '최소재고', '총발주량', '발주방침',
        '최소발주량', '리드타임', '발주단위',
      ],
      rows: [
        [1, '홍길동', 'A사', 'MAT001', '빨강', '자재A', 'Y', 100, 50, 30, '자동', 10, 5, 1],
      ] as (string | number | null)[][],
    };

    const materials = parseMaterials(data);

    expect(materials).toHaveLength(1);
    expect(materials[0].번호).toBe(1);
    expect(materials[0].담당자명).toBe('홍길동');
    expect(materials[0].거래처명).toBe('A사');
    expect(materials[0].자재코드).toBe('MAT001');
    expect(materials[0].색상).toBe('빨강');
    expect(materials[0].자재명).toBe('자재A');
    expect(materials[0].규격여부).toBe('Y');
    expect(materials[0].현재고량).toBe(100);
    expect(materials[0].최소재고).toBe(50);
    expect(materials[0].총발주량).toBe(30);
    expect(materials[0].발주방침).toBe('자동');
    expect(materials[0].최소발주량).toBe(10);
    expect(materials[0].리드타임).toBe(5);
    expect(materials[0].발주단위).toBe(1);
    expect(materials[0].날짜별청구량).toEqual({});
  });

  it('누락된 컬럼의 값은 기본값으로 처리한다', () => {
    const data = {
      headers: ['번호', '자재코드', '자재명'],
      rows: [[1, 'MAT001', '자재A']] as (string | number | null)[][],
    };

    const materials = parseMaterials(data);

    expect(materials[0].담당자명).toBe('');
    expect(materials[0].거래처명).toBe('');
    expect(materials[0].현재고량).toBe(0);
    expect(materials[0].최소재고).toBe(0);
    expect(materials[0].총발주량).toBe(0);
  });

  it('null 셀 값은 문자열 필드에서 빈 문자열, 숫자 필드에서 0으로 처리한다', () => {
    const data = {
      headers: [
        '번호', '담당자명', '거래처명', '자재코드', '색상▲', '자재명',
        '규격여부', '현재고량', '최소재고', '총발주량', '발주방침',
        '최소발주량', '리드타임', '발주단위',
      ],
      rows: [
        [null, null, null, null, null, null, null, null, null, null, null, null, null, null],
      ] as (string | number | null)[][],
    };

    const materials = parseMaterials(data);

    expect(materials[0].번호).toBe(0);
    expect(materials[0].담당자명).toBe('');
    expect(materials[0].자재코드).toBe('');
    expect(materials[0].현재고량).toBe(0);
    expect(materials[0].최소재고).toBe(0);
  });

  it('여러 행을 올바르게 변환한다', () => {
    const data = {
      headers: ['번호', '자재코드', '자재명', '현재고량'],
      rows: [
        [1, 'MAT001', '자재A', 100],
        [2, 'MAT002', '자재B', 200],
        [3, 'MAT003', '자재C', 300],
      ] as (string | number | null)[][],
    };

    const materials = parseMaterials(data);

    expect(materials).toHaveLength(3);
    expect(materials[0].자재코드).toBe('MAT001');
    expect(materials[1].자재코드).toBe('MAT002');
    expect(materials[2].자재코드).toBe('MAT003');
  });
});


describe('parseMaterials - 컬럼 순서 무관 매칭', () => {
  it('컬럼 순서가 완전히 뒤바뀌어도 헤더명 기준으로 올바르게 매핑한다', () => {
    // 거래처명 → 자재명 → 자재코드 → 담당자명 순서 (원본과 다름)
    const data = {
      headers: [
        '거래처명', '자재명', '자재코드', '담당자명',
        '현재고량', '최소재고', '총발주량', '번호',
      ],
      rows: [
        ['B사', '자재B', 'MAT002', '김철수', 200, 80, 50, 7],
      ] as (string | number | null)[][],
    };

    const materials = parseMaterials(data);

    expect(materials[0].거래처명).toBe('B사');
    expect(materials[0].자재명).toBe('자재B');
    expect(materials[0].자재코드).toBe('MAT002');
    expect(materials[0].담당자명).toBe('김철수');
    expect(materials[0].현재고량).toBe(200);
    expect(materials[0].최소재고).toBe(80);
    expect(materials[0].총발주량).toBe(50);
    expect(materials[0].번호).toBe(7);
  });

  it('헤더에 화살표(▲▼) 등 정렬 표시가 있어도 매칭한다', () => {
    const data = {
      headers: [
        '자재코드▲', '자재명▼', '현재고량', '최소재고', '담당자명',
      ],
      rows: [
        ['MAT001', '자재A', 100, 50, '홍길동'],
      ] as (string | number | null)[][],
    };

    const materials = parseMaterials(data);
    expect(materials[0].자재코드).toBe('MAT001');
    expect(materials[0].자재명).toBe('자재A');
    expect(materials[0].담당자명).toBe('홍길동');
  });

  it('헤더에 공백이 포함되어도 매칭한다', () => {
    const data = {
      headers: [
        ' 자재 코드 ', '자재 명', '현 재고 량', '최소재고',
      ],
      rows: [
        ['MAT001', '자재A', 100, 50],
      ] as (string | number | null)[][],
    };

    const materials = parseMaterials(data);
    expect(materials[0].자재코드).toBe('MAT001');
    expect(materials[0].자재명).toBe('자재A');
    expect(materials[0].현재고량).toBe(100);
    expect(materials[0].최소재고).toBe(50);
  });

  it('별칭(품목명, 품목코드 등)을 인식한다', () => {
    const data = {
      headers: [
        '품목코드', '품목명', '현재고', '안전재고', '거래처', '담당자',
      ],
      rows: [
        ['MAT001', '자재A', 100, 50, 'A사', '홍길동'],
      ] as (string | number | null)[][],
    };

    const materials = parseMaterials(data);
    expect(materials[0].자재코드).toBe('MAT001');
    expect(materials[0].자재명).toBe('자재A');
    expect(materials[0].현재고량).toBe(100);
    expect(materials[0].최소재고).toBe(50);
    expect(materials[0].거래처명).toBe('A사');
    expect(materials[0].담당자명).toBe('홍길동');
  });
});

describe('parseExcelFile - 컬럼 순서 무관 검증', () => {
  it('컬럼 순서가 다른 파일도 필수 컬럼 검증을 통과한다', async () => {
    // 자재명 → 자재코드 → 현재고량 → 최소재고 (원본 순서와 다름)
    const headers = ['자재명', '자재코드', '현재고량', '최소재고', '담당자명', '거래처명'];
    const rows = [['자재A', 'MAT001', 100, 50, '홍길동', 'A사']];
    const file = createExcelFile(headers, rows);

    const result = await parseExcelFile(file);
    expect(result.headers).toEqual(headers);
    expect(result.rows[0][0]).toBe('자재A');
    expect(result.rows[0][1]).toBe('MAT001');
  });

  it('별칭 헤더(품목코드, 품목명)만 있어도 필수 컬럼 검증을 통과한다', async () => {
    const headers = ['품목코드', '품목명', '현재고', '안전재고'];
    const rows = [['MAT001', '자재A', 100, 50]];
    const file = createExcelFile(headers, rows);

    const result = await parseExcelFile(file);
    expect(result.headers).toEqual(headers);
  });
});

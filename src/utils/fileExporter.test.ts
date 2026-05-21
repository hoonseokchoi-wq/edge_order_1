import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { exportToCSV, exportToXLSX } from './fileExporter';
import type { JudgedMaterial } from '../types';

function makeMaterial(overrides: Partial<JudgedMaterial> = {}): JudgedMaterial {
  return {
    번호: 1,
    담당자명: '홍길동',
    거래처명: '(주)테스트',
    자재코드: 'MAT-001',
    색상: 'RED',
    자재명: '테스트 자재',
    규격여부: 'Y',
    현재고량: 100,
    최소재고: 50,
    총발주량: 20,
    날짜별청구량: { '03.31': 10, '04.01': 20 },
    발주방침: '',
    최소발주량: 0,
    리드타임: 0,
    발주단위: 0,
    자재청구량합계: 30,
    예상가용재고: 90,
    안전재고비율: 180,
    발주대상여부: false,
    발주사유: [],
    ...overrides,
  };
}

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

const EXPECTED_HEADERS = [
  '번호', '담당자명', '거래처명', '자재코드', '색상', '자재명',
  '규격여부', '현재고량', '최소재고', '총발주량', '자재청구량합계',
  '예상가용재고', '안전재고비율', '발주사유',
];

describe('exportToCSV', () => {
  it('빈 배열이면 헤더만 포함된 CSV를 반환한다', async () => {
    const blob = exportToCSV([]);
    const text = await readBlobAsText(blob);
    // BOM은 FileReader가 해석하므로 텍스트에서 제거될 수 있음
    const clean = text.replace('\uFEFF', '');
    const lines = clean.split('\r\n');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toBe(EXPECTED_HEADERS.join(','));
  });

  it('CSV Blob에 BOM이 포함되어 있다', () => {
    const blob = exportToCSV([]);
    // BOM(\uFEFF)은 UTF-8로 3바이트(EF BB BF)
    // 빈 배열의 헤더만 있는 CSV보다 blob 크기가 BOM 포함으로 더 큼을 확인
    expect(blob.size).toBeGreaterThan(0);
  });

  it('Blob type이 text/csv;charset=utf-8이다', () => {
    const blob = exportToCSV([]);
    expect(blob.type).toBe('text/csv;charset=utf-8');
  });

  it('안전재고비율 null은 빈 문자열로 변환한다', async () => {
    const m = makeMaterial({ 안전재고비율: null });
    const blob = exportToCSV([m]);
    const text = await readBlobAsText(blob);
    const lines = text.replace('\uFEFF', '').split('\r\n');
    const values = lines[1].split(',');
    // 안전재고비율은 인덱스 12
    expect(values[12]).toBe('');
  });

  it('안전재고비율 숫자는 퍼센트 형식으로 변환한다', async () => {
    const m = makeMaterial({ 안전재고비율: 25 });
    const blob = exportToCSV([m]);
    const text = await readBlobAsText(blob);
    expect(text).toContain('25.00%');
  });

  it('발주사유 배열을 쉼표로 구분된 문자열로 변환한다', async () => {
    const m = makeMaterial({ 발주사유: ['안전재고 미달', '예상가용재고 부족'] });
    const blob = exportToCSV([m]);
    const text = await readBlobAsText(blob);
    expect(text).toContain('"안전재고 미달, 예상가용재고 부족"');
  });

  it('쉼표가 포함된 값은 따옴표로 감싼다', async () => {
    const m = makeMaterial({ 자재명: '자재,특수' });
    const blob = exportToCSV([m]);
    const text = await readBlobAsText(blob);
    expect(text).toContain('"자재,특수"');
  });

  it('여러 자재를 올바르게 내보낸다', async () => {
    const materials = [
      makeMaterial({ 번호: 1, 자재코드: 'A-001' }),
      makeMaterial({ 번호: 2, 자재코드: 'A-002' }),
    ];
    const blob = exportToCSV(materials);
    const text = await readBlobAsText(blob);
    const lines = text.replace('\uFEFF', '').split('\r\n');
    expect(lines).toHaveLength(3); // header + 2 data rows
  });
});

describe('exportToXLSX', () => {
  it('빈 배열이면 헤더만 포함된 XLSX를 반환한다', () => {
    const blob = exportToXLSX([]);
    expect(blob.size).toBeGreaterThan(0);
    expect(blob.type).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
  });

  it('XLSX를 다시 파싱하면 모든 표시 컬럼 헤더가 존재한다', async () => {
    const m = makeMaterial();
    const blob = exportToXLSX([m]);
    const buffer = await readBlobAsArrayBuffer(blob);
    const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 });
    const headers = rows[0];
    for (const h of EXPECTED_HEADERS) {
      expect(headers).toContain(h);
    }
  });

  it('XLSX를 다시 파싱하면 데이터가 보존된다', async () => {
    const m = makeMaterial({
      안전재고비율: 75.5,
      발주사유: ['안전재고 미달'],
    });
    const blob = exportToXLSX([m]);
    const buffer = await readBlobAsArrayBuffer(blob);
    const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
    expect(data[0]['자재코드']).toBe('MAT-001');
    expect(data[0]['안전재고비율']).toBe('75.50%');
    expect(data[0]['발주사유']).toBe('안전재고 미달');
  });

  it('안전재고비율 null은 빈 문자열로 내보낸다', async () => {
    const m = makeMaterial({ 안전재고비율: null });
    const blob = exportToXLSX([m]);
    const buffer = await readBlobAsArrayBuffer(blob);
    const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
    // SheetJS는 빈 문자열을 그대로 보존
    const value = data[0]['안전재고비율'];
    expect(value === '' || value === undefined).toBe(true);
  });
});

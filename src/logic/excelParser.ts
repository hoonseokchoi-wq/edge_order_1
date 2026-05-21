/**
 * ExcelParser — 엑셀 파일(.xls/.xlsx)을 파싱하여 헤더와 데이터 행을 반환하는 모듈
 *
 * 핵심 원칙: 컬럼은 "위치(인덱스)"가 아닌 "명칭"으로 매핑한다.
 * - 사용자마다 컬럼 순서가 다를 수 있으므로 헤더명으로만 매칭
 * - 헤더는 정규화하여 공백/특수문자(▲▼)/약어 등 사소한 차이를 흡수
 * - 별칭(alias) 사전을 통해 동일한 의미의 다양한 표기를 모두 인식
 */
import * as XLSX from 'xlsx';
import { toSafeNumber } from '../utils/numberUtils';
import type { ParsedExcelData, ParsedMaterial } from '../types';

/**
 * 헤더 문자열을 정규화한다.
 * - 좌우 공백 제거
 * - 모든 공백 제거 ("자재 코드" → "자재코드")
 * - 정렬 표시 화살표 ▲▼△▽↑↓ 제거 ("색상▲" → "색상")
 * - 괄호와 그 내용 제거 ("담당자명(이름)" → "담당자명")
 * - 소문자 변환 (영문 호환)
 */
function normalizeHeader(header: string | null | undefined): string {
  if (header == null) return '';
  return String(header)
    .replace(/[▲▼△▽↑↓]/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, '')
    .trim()
    .toLowerCase();
}

/**
 * 자재 필드별 인식 가능한 헤더명 목록 (별칭 포함).
 * 정규화된 형태로 비교하므로 공백/대소문자/특수문자는 신경쓰지 않아도 됨.
 * 첫 번째 항목이 표준 명칭이며, 나머지는 사용자 파일에서 발견될 수 있는 변형.
 */
const COLUMN_ALIASES: Record<string, string[]> = {
  번호: ['번호', 'no', '순번', '순위'],
  담당자명: ['담당자명', '담당자', '담당'],
  거래처명: ['거래처명', '거래처', '업체명', '업체'],
  자재코드: ['자재코드', '품목코드', '자재번호', '품번', '코드'],
  색상: ['색상', '컬러', 'color'],
  자재명: ['자재명', '품목명', '품명', '자재이름'],
  규격여부: ['규격여부', '규격'],
  현재고량: ['현재고량', '현재고', '재고량', '재고'],
  최소재고: ['최소재고', '최소재고량', '안전재고'],
  총발주량: ['총발주량', '발주량', '총발주', '미입고량', '미입고'],
  발주방침: ['발주방침', '방침'],
  최소발주량: ['최소발주량', '최소주문량', '최소발주'],
  리드타임: ['리드타임', '리드', 'leadtime', 'lead time'],
  발주단위: ['발주단위', '주문단위', '단위'],
};

/** 필수 컬럼 (표준 명칭 기준) */
const REQUIRED_FIELDS = ['자재코드', '자재명', '현재고량', '최소재고'];

/** 숫자로 변환해야 하는 필드 (표준 명칭 기준) */
const NUMERIC_FIELDS = [
  '번호',
  '현재고량',
  '최소재고',
  '총발주량',
  '최소발주량',
  '리드타임',
  '발주단위',
];

/**
 * 헤더 배열에서 특정 자재 필드의 컬럼 인덱스를 찾는다.
 * 별칭을 모두 시도하며, 정규화 후 매칭한다.
 *
 * @returns 인덱스 또는 -1 (찾지 못한 경우)
 */
function findFieldColumnIndex(headers: string[], field: string): number {
  const aliases = COLUMN_ALIASES[field] ?? [field];
  const normalizedAliases = aliases.map(normalizeHeader);

  for (let i = 0; i < headers.length; i++) {
    const normalized = normalizeHeader(headers[i]);
    if (normalized && normalizedAliases.includes(normalized)) {
      return i;
    }
  }
  return -1;
}

/**
 * 엑셀 파일을 파싱하여 헤더와 데이터 행을 반환한다.
 * - 첫 번째 시트의 헤더 행(1행)과 데이터 행(2행~)을 반환
 * - 필수 컬럼 존재 여부 검증 (별칭 모두 인정)
 * - 숫자 컬럼의 빈 셀/비숫자 값은 toSafeNumber로 0 처리
 */
export async function parseExcelFile(file: File): Promise<ParsedExcelData> {
  const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
    reader.readAsArrayBuffer(file);
  });
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('파일에 시트가 없습니다.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawData: (string | number | null)[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: null,
  });

  if (rawData.length === 0) {
    throw new Error('데이터가 없습니다.');
  }

  // 첫 번째 행을 헤더로 사용 (원본 그대로 보존, trim만 적용)
  const headers = rawData[0].map((cell) => (cell != null ? String(cell).trim() : ''));

  // 필수 컬럼 존재 여부 검증 (별칭으로도 인정)
  const missingColumns = REQUIRED_FIELDS.filter(
    (field) => findFieldColumnIndex(headers, field) === -1,
  );
  if (missingColumns.length > 0) {
    throw new Error(`필수 컬럼이 누락되었습니다: ${missingColumns.join(', ')}`);
  }

  // 숫자 컬럼 인덱스 식별 (NUMERIC_FIELDS의 별칭을 모두 검색)
  const numericColumnIndices = new Set<number>();
  for (const field of NUMERIC_FIELDS) {
    const idx = findFieldColumnIndex(headers, field);
    if (idx !== -1) {
      numericColumnIndices.add(idx);
    }
  }

  // 데이터 행 처리 (2행부터)
  const rows: (string | number | null)[][] = rawData.slice(1).map((row) => {
    return row.map((cell, colIdx) => {
      if (numericColumnIndices.has(colIdx)) {
        return toSafeNumber(cell);
      }
      return cell;
    });
  });

  return { headers, rows };
}

/**
 * ParsedExcelData의 행을 ParsedMaterial 배열로 변환한다.
 * 컬럼 매핑은 헤더명(별칭 포함) 기반으로 동적으로 수행한다.
 * → 컬럼 순서가 어떻게 바뀌어도, 헤더명만 일치하면 정상 매핑된다.
 */
export function parseMaterials(data: ParsedExcelData): ParsedMaterial[] {
  const { headers, rows } = data;

  // 각 자재 필드의 컬럼 인덱스를 헤더명 기반으로 찾기
  const columnIndices: Record<string, number> = {};
  for (const field of Object.keys(COLUMN_ALIASES)) {
    columnIndices[field] = findFieldColumnIndex(headers, field);
  }

  return rows.map((row) => {
    const getCell = (field: string): string | number | null => {
      const idx = columnIndices[field];
      if (idx === -1 || idx >= row.length) return null;
      return row[idx];
    };

    const getStringCell = (field: string): string => {
      const val = getCell(field);
      return val != null ? String(val) : '';
    };

    const getNumberCell = (field: string): number => {
      return toSafeNumber(getCell(field));
    };

    // 날짜별 청구량은 여기서는 빈 객체로 초기화
    // (ColumnDetector + OrderJudgementEngine에서 채움)
    const 날짜별청구량: Record<string, number> = {};

    return {
      번호: getNumberCell('번호'),
      담당자명: getStringCell('담당자명'),
      거래처명: getStringCell('거래처명'),
      자재코드: getStringCell('자재코드'),
      색상: getStringCell('색상'),
      자재명: getStringCell('자재명'),
      규격여부: getStringCell('규격여부'),
      현재고량: getNumberCell('현재고량'),
      최소재고: getNumberCell('최소재고'),
      총발주량: getNumberCell('총발주량'),
      날짜별청구량,
      발주방침: getStringCell('발주방침'),
      최소발주량: getNumberCell('최소발주량'),
      리드타임: getNumberCell('리드타임'),
      발주단위: getNumberCell('발주단위'),
    };
  });
}

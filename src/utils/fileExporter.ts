import * as XLSX from 'xlsx';
import type { JudgedMaterial } from '../types';

/** 표시 컬럼 정의 */
const DISPLAY_COLUMNS = [
  { key: '번호', header: '번호' },
  { key: '담당자명', header: '담당자명' },
  { key: '거래처명', header: '거래처명' },
  { key: '자재코드', header: '자재코드' },
  { key: '색상', header: '색상' },
  { key: '자재명', header: '자재명' },
  { key: '규격여부', header: '규격여부' },
  { key: '현재고량', header: '현재고량' },
  { key: '최소재고', header: '최소재고' },
  { key: '총발주량', header: '총발주량' },
  { key: '자재청구량합계', header: '자재청구량합계' },
  { key: '예상가용재고', header: '예상가용재고' },
  { key: '안전재고비율', header: '안전재고비율' },
  { key: '발주사유', header: '발주사유' },
] as const;

/**
 * JudgedMaterial을 표시용 행 데이터로 변환
 */
function toDisplayRow(m: JudgedMaterial): Record<string, string | number> {
  return {
    번호: m.번호,
    담당자명: m.담당자명,
    거래처명: m.거래처명,
    자재코드: m.자재코드,
    색상: m.색상,
    자재명: m.자재명,
    규격여부: m.규격여부,
    현재고량: m.현재고량,
    최소재고: m.최소재고,
    총발주량: m.총발주량,
    자재청구량합계: m.자재청구량합계,
    예상가용재고: m.예상가용재고,
    안전재고비율: m.안전재고비율 == null ? '' : `${m.안전재고비율.toFixed(2)}%`,
    발주사유: m.발주사유.join(', '),
  };
}

/**
 * CSV 셀 값 이스케이프 처리
 */
function escapeCSVValue(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * 발주 대상 자재 목록을 CSV Blob으로 내보내기
 */
export function exportToCSV(materials: JudgedMaterial[]): Blob {
  const headers = DISPLAY_COLUMNS.map((c) => c.header);
  const headerLine = headers.map(escapeCSVValue).join(',');

  const dataLines = materials.map((m) => {
    const row = toDisplayRow(m);
    return DISPLAY_COLUMNS.map((c) => escapeCSVValue(row[c.key])).join(',');
  });

  const BOM = '\uFEFF';
  const csv = BOM + [headerLine, ...dataLines].join('\r\n');

  return new Blob([csv], { type: 'text/csv;charset=utf-8' });
}

/**
 * 발주 대상 자재 목록을 XLSX Blob으로 내보내기
 */
export function exportToXLSX(materials: JudgedMaterial[]): Blob {
  const rows = materials.map(toDisplayRow);
  const ws = XLSX.utils.json_to_sheet(rows, {
    header: DISPLAY_COLUMNS.map((c) => c.key),
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '발주대상');

  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

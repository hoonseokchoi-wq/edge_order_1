/**
 * 숫자 변환 및 파일 확장자 검증 유틸리티
 */

/**
 * 임의의 값을 안전한 숫자로 변환한다.
 * null, undefined, 빈 문자열, 비숫자 문자열은 0으로 변환.
 * NaN, Infinity도 0으로 처리.
 */
export function toSafeNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') return 0;
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : 0;
  }
  return 0;
}

/**
 * 파일명이 유효한 엑셀 확장자(.xls 또는 .xlsx)인지 검증한다.
 * 대소문자 구분 없이 검사.
 */
export function isValidExcelExtension(filename: string): boolean {
  const lower = filename.toLowerCase();
  return lower.endsWith('.xlsx') || lower.endsWith('.xls');
}

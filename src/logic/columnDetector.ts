/**
 * ColumnDetector — 헤더 배열에서 날짜 컬럼(MM.DD 형식)을 인식하는 모듈
 */

/** MM.DD 형식 정규식: 정확히 두 자리 숫자.두 자리 숫자 */
const DATE_HEADER_REGEX = /^\d{2}\.\d{2}$/;

/** 제외 키워드 목록 */
const EXCLUDE_KEYWORDS = ['이전', '이후'];

/**
 * 헤더 배열에서 MM.DD 형식에 정확히 일치하는 컬럼 인덱스를 반환한다.
 * "이전" 또는 "이후" 키워드를 포함하는 컬럼은 제외한다.
 *
 * @param headers - 엑셀 헤더 문자열 배열
 * @returns MM.DD 형식 날짜 컬럼의 인덱스 배열
 */
export function detectDateColumns(headers: string[]): number[] {
  const indices: number[] = [];

  for (let i = 0; i < headers.length; i++) {
    const header = headers[i];
    if (typeof header !== 'string') continue;

    const trimmed = header.trim();

    // "이전" 또는 "이후" 키워드 포함 시 제외
    if (EXCLUDE_KEYWORDS.some((kw) => trimmed.includes(kw))) continue;

    // MM.DD 형식 정규식 매칭
    if (DATE_HEADER_REGEX.test(trimmed)) {
      indices.push(i);
    }
  }

  return indices;
}

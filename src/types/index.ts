/** 엑셀 파싱 결과 */
export interface ParsedExcelData {
  headers: string[];
  rows: (string | number | null)[][];
}

/** 파싱된 자재 데이터 */
export interface ParsedMaterial {
  번호: number;
  담당자명: string;
  거래처명: string;
  자재코드: string;
  색상: string;
  자재명: string;
  규격여부: string;
  현재고량: number;
  최소재고: number;
  총발주량: number;
  날짜별청구량: Record<string, number>;
  발주방침: string;
  최소발주량: number;
  리드타임: number;
  발주단위: number;
}

/** 발주 판별 완료된 자재 */
export interface JudgedMaterial extends ParsedMaterial {
  자재청구량합계: number;
  예상가용재고: number;
  안전재고비율: number | null;
  발주대상여부: boolean;
  발주사유: string[];
}

/** 필터 상태 */
export interface FilterState {
  담당자명: string | null;
  거래처명: string | null;
  발주사유: string | null;
}

/** 정렬 설정 */
export interface SortConfig {
  column: string;
  direction: 'asc' | 'desc';
}

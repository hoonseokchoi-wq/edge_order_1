/**
 * OrderJudgementEngine — 발주 판별 엔진
 *
 * 자재별 청구량 합계를 계산하고, 발주 대상 여부를 판별한다.
 *
 * 발주대상 =
 *   (자재청구량합계 >= 1)
 *   AND (
 *     (안전재고비율 < 안전재고비율기준)   -- (현재고량 + 총발주량 - 자재청구량합계) / 최소재고 < 기준값
 *     OR
 *     (예상가용재고 < 예상가용재고기준)     -- 현재고량 + 총발주량 - 자재청구량합계 < 기준값
 *   )
 *
 * 예외: 최소재고 == 0 → 안전재고비율 조건 미적용, 예상가용재고 조건만 판별
 */
import { toSafeNumber } from '../utils/numberUtils';
import type { ParsedExcelData, ParsedMaterial, JudgedMaterial } from '../types';

/**
 * ParsedMaterial 배열에 날짜별 청구량을 채운다.
 * parseMaterials에서 생성된 자재의 날짜별청구량은 빈 객체이므로,
 * 원본 행 데이터와 날짜 컬럼 인덱스를 사용하여 값을 채운다.
 *
 * @param materials - parseMaterials로 생성된 자재 배열
 * @param data - parseExcelFile로 파싱된 원본 데이터 (헤더 + 행)
 * @param dateColumnIndices - detectDateColumns로 인식된 날짜 컬럼 인덱스 배열
 * @returns 날짜별청구량이 채워진 ParsedMaterial 배열 (원본 배열을 변경하지 않음)
 */
export function populateDateQuantities(
  materials: ParsedMaterial[],
  data: ParsedExcelData,
  dateColumnIndices: number[],
): ParsedMaterial[] {
  const { headers, rows } = data;

  return materials.map((material, rowIndex) => {
    const row = rows[rowIndex];
    const 날짜별청구량: Record<string, number> = {};

    for (const colIdx of dateColumnIndices) {
      const headerName = headers[colIdx] ?? '';
      const cellValue = row && colIdx < row.length ? row[colIdx] : null;
      날짜별청구량[headerName] = toSafeNumber(cellValue);
    }

    return { ...material, 날짜별청구량 };
  });
}

/**
 * MM.DD 형식의 날짜 키를 현재 연도 기준 Date 객체로 변환한다.
 * 예: "04.01" → 2026-04-01
 */
function parseDateKey(key: string): Date | null {
  const match = key.match(/^(\d{2})\.(\d{2})$/);
  if (!match) return null;
  const month = parseInt(match[1], 10);
  const day = parseInt(match[2], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const now = new Date();
  return new Date(now.getFullYear(), month - 1, day);
}

/**
 * 오늘 날짜의 자정(00:00:00)을 반환한다.
 * 테스트에서 오버라이드할 수 있도록 별도 함수로 분리.
 */
export function getToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * 자재 목록에 대해 발주 판별을 수행한다.
 * 각 자재의 날짜별청구량이 이미 채워져 있어야 한다.
 * 자재청구량합계는 오늘(d) 이후, 즉 d+1일부터의 청구량만 합산한다.
 *
 * @param materials - 날짜별청구량이 채워진 ParsedMaterial 배열
 * @param today - 기준 날짜 (기본값: 오늘). 테스트 시 주입 가능.
 * @param 안전재고비율기준 - 안전재고비율 기준값 (기본값: 100%)
 * @param 예상가용재고기준 - 예상가용재고 기준값 (기본값: 10)
 * @returns 발주 판별 결과가 포함된 JudgedMaterial 배열
 */
export function judgeOrderNeed(
  materials: ParsedMaterial[], 
  today?: Date,
  안전재고비율기준: number = 100,
  예상가용재고기준: number = 10,
): JudgedMaterial[] {
  const baseDate = today ?? getToday();

  return materials.map((material) => {
    // 자재청구량합계: d+1일부터의 날짜별청구량만 합산
    let 자재청구량합계 = 0;
    for (const [dateKey, qty] of Object.entries(material.날짜별청구량)) {
      const date = parseDateKey(dateKey);
      if (date && date > baseDate) {
        자재청구량합계 += qty;
      }
    }

    // 예상가용재고 = 현재고량 + 총발주량 - 자재청구량합계
    const 예상가용재고 = material.현재고량 + material.총발주량 - 자재청구량합계;

    // 안전재고비율 = (현재고량 + 총발주량 - 자재청구량합계) / 최소재고 × 100
    // 최소재고가 0이면 null
    const 안전재고비율 =
      material.최소재고 === 0
        ? null
        : (예상가용재고 / material.최소재고) * 100;

    // 발주사유 판별
    const 발주사유: string[] = [];

    if (자재청구량합계 >= 1) {
      // 안전재고비율 조건: 최소재고 > 0일 때만 적용
      if (안전재고비율 !== null && 안전재고비율 < 안전재고비율기준) {
        발주사유.push('안전재고 미달');
      }

      // 예상가용재고 조건: 항상 적용
      if (예상가용재고 < 예상가용재고기준) {
        발주사유.push('예상가용재고 부족');
      }
    }

    // 발주대상여부: 자재청구량합계 >= 1 AND 발주사유가 1개 이상
    const 발주대상여부 = 자재청구량합계 >= 1 && 발주사유.length > 0;

    return {
      ...material,
      자재청구량합계,
      예상가용재고,
      안전재고비율,
      발주대상여부,
      발주사유,
    };
  });
}

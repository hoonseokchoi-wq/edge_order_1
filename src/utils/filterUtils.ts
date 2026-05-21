import type { JudgedMaterial, FilterState, SortConfig } from '../types';

/**
 * 자재 목록을 검색어와 필터 조건으로 필터링한다.
 * - 검색: 자재코드 또는 자재명에 검색어 포함 (대소문자 무시)
 * - 필터: 담당자명, 거래처명, 발주사유 (AND 조합)
 */
export function filterMaterials(
  materials: JudgedMaterial[],
  searchQuery: string,
  filters: FilterState,
): JudgedMaterial[] {
  return materials.filter((m) => {
    // 검색어 필터
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesCode = m.자재코드.toLowerCase().includes(query);
      const matchesName = m.자재명.toLowerCase().includes(query);
      if (!matchesCode && !matchesName) return false;
    }

    // 담당자명 필터
    if (filters.담당자명 !== null && m.담당자명 !== filters.담당자명) {
      return false;
    }

    // 거래처명 필터
    if (filters.거래처명 !== null && m.거래처명 !== filters.거래처명) {
      return false;
    }

    // 발주사유 필터
    if (filters.발주사유 !== null && !m.발주사유.includes(filters.발주사유)) {
      return false;
    }

    return true;
  });
}

/**
 * 자재 목록을 지정된 컬럼과 방향으로 정렬한다.
 * 입력 배열을 변경하지 않고 새 배열을 반환한다.
 */
export function sortMaterials(
  materials: JudgedMaterial[],
  sortConfig: SortConfig,
): JudgedMaterial[] {
  const { column, direction } = sortConfig;

  return [...materials].sort((a, b) => {
    const aVal = (a as unknown as Record<string, unknown>)[column];
    const bVal = (b as unknown as Record<string, unknown>)[column];

    let comparison: number;

    if (typeof aVal === 'number' && typeof bVal === 'number') {
      comparison = aVal - bVal;
    } else {
      comparison = String(aVal ?? '').localeCompare(String(bVal ?? ''));
    }

    return direction === 'asc' ? comparison : -comparison;
  });
}

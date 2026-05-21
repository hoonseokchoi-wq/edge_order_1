import React, { useState } from 'react';
import type { JudgedMaterial, SortConfig } from '../types';

interface ResultTableProps {
  materials: JudgedMaterial[];
  sortConfig: SortConfig;
  onSort: (column: string) => void;
  checkedRows: Set<string>;
  onCheckRow: (materialKey: string) => void;
}

const ITEMS_PER_PAGE = 10;

interface ColumnDef {
  key: string;
  label: string;
}

const columns: ColumnDef[] = [
  { key: '번호', label: '번호' },
  { key: '색상', label: '색상' },
  { key: '자재코드', label: '자재코드' },
  { key: '자재명', label: '자재명' },
  { key: '거래처명', label: '거래처명' },
  { key: '규격여부', label: '규격여부' },
  { key: '현재고량', label: '현재고량' },
  { key: '최소재고', label: '최소재고' },
  { key: '총발주량', label: '총발주량' },
  { key: '자재청구량합계', label: '자재청구량합계' },
  { key: '예상가용재고', label: '예상가용재고' },
  { key: '안전재고비율', label: '안전재고비율' },
  { key: '발주사유', label: '발주사유' },
];

const formatSafetyStockRatio = (value: number | null): string => {
  if (value === null) return '-';
  return `${value.toFixed(2)}%`;
};

const formatOrderReasons = (reasons: string[]): string => {
  return reasons.join(', ');
};

const getCellValue = (material: JudgedMaterial, key: string): string | number => {
  switch (key) {
    case '안전재고비율':
      return formatSafetyStockRatio(material.안전재고비율);
    case '발주사유':
      return formatOrderReasons(material.발주사유);
    default:
      return material[key as keyof JudgedMaterial] as string | number;
  }
};

/**
 * D+1일(내일) 날짜를 MM.DD 형식으로 반환
 */
const getTomorrowDateKey = (): string => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const day = String(tomorrow.getDate()).padStart(2, '0');
  return `${month}.${day}`;
};

/**
 * 긴급 자재 여부 확인: D+1일에 청구량이 있고 현재고량이 0인 경우
 */
const isUrgentMaterial = (material: JudgedMaterial): boolean => {
  const tomorrowKey = getTomorrowDateKey();
  const tomorrowDemand = material.날짜별청구량[tomorrowKey] || 0;
  return material.현재고량 === 0 && tomorrowDemand > 0;
};

export const ResultTable: React.FC<ResultTableProps> = ({ 
  materials, 
  sortConfig, 
  onSort,
  checkedRows,
  onCheckRow,
}) => {
  const [currentPage, setCurrentPage] = useState(1);

  if (materials.length === 0) {
    return (
      <div style={{ padding: '24px', textAlign: 'center', color: '#888', fontSize: '14px' }}>
        발주 대상 자재가 없습니다
      </div>
    );
  }

  const totalPages = Math.ceil(materials.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const currentMaterials = materials.slice(startIndex, endIndex);

  const getSortIndicator = (columnKey: string): string => {
    if (sortConfig.column !== columnKey) return '';
    return sortConfig.direction === 'asc' ? ' ▲' : ' ▼';
  };

  const getMaterialKey = (material: JudgedMaterial, index: number): string => {
    return `${material.자재코드}-${startIndex + index}`;
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  return (
    <div>
      <div style={{ overflowX: 'auto' }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '13px',
            whiteSpace: 'nowrap',
          }}
        >
          <thead>
            <tr>
              <th
                style={{
                  padding: '8px 12px',
                  backgroundColor: '#f5f5f5',
                  borderBottom: '2px solid #ddd',
                  textAlign: 'center',
                  fontWeight: 600,
                  width: '40px',
                }}
              >
                선택
              </th>
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => onSort(col.key)}
                  style={{
                    padding: '8px 12px',
                    backgroundColor: '#f5f5f5',
                    borderBottom: '2px solid #ddd',
                    cursor: 'pointer',
                    userSelect: 'none',
                    textAlign: 'left',
                    fontWeight: 600,
                    color: sortConfig.column === col.key ? '#1976d2' : '#333',
                  }}
                >
                  {col.label}{getSortIndicator(col.key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {currentMaterials.map((material, index) => {
              const materialKey = getMaterialKey(material, index);
              const isChecked = checkedRows.has(materialKey);
              const isUrgent = isUrgentMaterial(material);
              
              return (
                <tr
                  key={materialKey}
                  style={{ 
                    backgroundColor: isChecked 
                      ? '#fff9c4' 
                      : (index % 2 === 0 ? '#fff' : '#fafafa'),
                  }}
                >
                  <td
                    style={{
                      padding: '6px 12px',
                      borderBottom: '1px solid #eee',
                      textAlign: 'center',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onCheckRow(materialKey)}
                      style={{ cursor: 'pointer' }}
                    />
                  </td>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      style={{
                        padding: '6px 12px',
                        borderBottom: '1px solid #eee',
                        color: isUrgent ? '#dc2626' : 'inherit',
                        fontWeight: isUrgent ? 700 : 'normal',
                      }}
                    >
                      {getCellValue(material, col.key)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div style={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center',
          gap: '8px',
          marginTop: '16px',
          padding: '16px 0',
        }}>
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
            style={{
              padding: '6px 12px',
              border: '1px solid #ddd',
              backgroundColor: currentPage === 1 ? '#f5f5f5' : '#fff',
              cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
              borderRadius: '4px',
              fontSize: '13px',
            }}
          >
            이전
          </button>

          <div style={{ display: 'flex', gap: '4px' }}>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => handlePageChange(page)}
                style={{
                  padding: '6px 12px',
                  border: '1px solid #ddd',
                  backgroundColor: currentPage === page ? '#1976d2' : '#fff',
                  color: currentPage === page ? '#fff' : '#333',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  fontSize: '13px',
                  fontWeight: currentPage === page ? 600 : 400,
                }}
              >
                {page}
              </button>
            ))}
          </div>

          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            style={{
              padding: '6px 12px',
              border: '1px solid #ddd',
              backgroundColor: currentPage === totalPages ? '#f5f5f5' : '#fff',
              cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
              borderRadius: '4px',
              fontSize: '13px',
            }}
          >
            다음
          </button>

          <span style={{ marginLeft: '16px', fontSize: '13px', color: '#666' }}>
            {startIndex + 1}-{Math.min(endIndex, materials.length)} / 총 {materials.length}개
          </span>
        </div>
      )}
    </div>
  );
};

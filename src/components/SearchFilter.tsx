import React from 'react';
import type { FilterState } from '../types';

export interface FilterOptions {
  담당자명: string[];
  거래처명: string[];
  발주사유: string[];
}

interface SearchFilterProps {
  onSearchChange: (query: string) => void;
  onFilterChange: (filters: FilterState) => void;
  filterOptions: FilterOptions;
}

export const SearchFilter: React.FC<SearchFilterProps> = ({
  onSearchChange,
  onFilterChange,
  filterOptions,
}) => {
  const [filters, setFilters] = React.useState<FilterState>({
    담당자명: null,
    거래처명: null,
    발주사유: null,
  });

  const handleFilterChange = (key: keyof FilterState, value: string) => {
    const newFilters: FilterState = {
      ...filters,
      [key]: value === '' ? null : value,
    };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  return (
    <div
      style={{
        display: 'flex',
        gap: '12px',
        padding: '12px 16px',
        backgroundColor: '#f0f4f8',
        borderRadius: '8px',
        alignItems: 'center',
        flexWrap: 'wrap',
      }}
    >
      <input
        type="text"
        placeholder="자재코드 또는 자재명 검색"
        onChange={(e) => onSearchChange(e.target.value)}
        style={{
          padding: '6px 12px',
          border: '1px solid #ccc',
          borderRadius: '4px',
          fontSize: '14px',
          minWidth: '200px',
        }}
      />

      {(['담당자명', '거래처명', '발주사유'] as const).map((key) => (
        <select
          key={key}
          value={filters[key] ?? ''}
          onChange={(e) => handleFilterChange(key, e.target.value)}
          style={{
            padding: '6px 12px',
            border: '1px solid #ccc',
            borderRadius: '4px',
            fontSize: '14px',
          }}
        >
          <option value="">전체 ({key})</option>
          {filterOptions[key].map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ))}
    </div>
  );
};

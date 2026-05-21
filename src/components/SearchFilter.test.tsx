import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SearchFilter } from './SearchFilter';
import type { FilterOptions } from './SearchFilter';

const defaultFilterOptions: FilterOptions = {
  담당자명: ['홍길동', '김철수'],
  거래처명: ['A업체', 'B업체'],
  발주사유: ['안전재고 미달', '예상가용재고 부족'],
};

describe('SearchFilter', () => {
  it('검색 입력 필드를 렌더링한다', () => {
    render(
      <SearchFilter
        onSearchChange={() => {}}
        onFilterChange={() => {}}
        filterOptions={defaultFilterOptions}
      />,
    );

    expect(screen.getByPlaceholderText('자재코드 또는 자재명 검색')).toBeInTheDocument();
  });

  it('3개의 필터 드롭다운을 렌더링한다', () => {
    render(
      <SearchFilter
        onSearchChange={() => {}}
        onFilterChange={() => {}}
        filterOptions={defaultFilterOptions}
      />,
    );

    expect(screen.getByText('전체 (담당자명)')).toBeInTheDocument();
    expect(screen.getByText('전체 (거래처명)')).toBeInTheDocument();
    expect(screen.getByText('전체 (발주사유)')).toBeInTheDocument();
  });

  it('검색 입력 시 onSearchChange를 호출한다', () => {
    const onSearchChange = vi.fn();
    render(
      <SearchFilter
        onSearchChange={onSearchChange}
        onFilterChange={() => {}}
        filterOptions={defaultFilterOptions}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('자재코드 또는 자재명 검색'), {
      target: { value: 'ABC' },
    });

    expect(onSearchChange).toHaveBeenCalledWith('ABC');
  });

  it('드롭다운 변경 시 onFilterChange를 호출한다', () => {
    const onFilterChange = vi.fn();
    render(
      <SearchFilter
        onSearchChange={() => {}}
        onFilterChange={onFilterChange}
        filterOptions={defaultFilterOptions}
      />,
    );

    const selects = screen.getAllByRole('combobox');
    // 담당자명 드롭다운 변경
    fireEvent.change(selects[0], { target: { value: '홍길동' } });

    expect(onFilterChange).toHaveBeenCalledWith({
      담당자명: '홍길동',
      거래처명: null,
      발주사유: null,
    });
  });

  it('"전체" 선택 시 해당 필터를 null로 설정한다', () => {
    const onFilterChange = vi.fn();
    render(
      <SearchFilter
        onSearchChange={() => {}}
        onFilterChange={onFilterChange}
        filterOptions={defaultFilterOptions}
      />,
    );

    const selects = screen.getAllByRole('combobox');
    // 먼저 값 선택
    fireEvent.change(selects[0], { target: { value: '홍길동' } });
    // 다시 "전체" 선택
    fireEvent.change(selects[0], { target: { value: '' } });

    expect(onFilterChange).toHaveBeenLastCalledWith({
      담당자명: null,
      거래처명: null,
      발주사유: null,
    });
  });

  it('filterOptions의 옵션들이 드롭다운에 표시된다', () => {
    render(
      <SearchFilter
        onSearchChange={() => {}}
        onFilterChange={() => {}}
        filterOptions={defaultFilterOptions}
      />,
    );

    expect(screen.getByText('홍길동')).toBeInTheDocument();
    expect(screen.getByText('김철수')).toBeInTheDocument();
    expect(screen.getByText('A업체')).toBeInTheDocument();
    expect(screen.getByText('B업체')).toBeInTheDocument();
    expect(screen.getByText('안전재고 미달')).toBeInTheDocument();
    expect(screen.getByText('예상가용재고 부족')).toBeInTheDocument();
  });
});

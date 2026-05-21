import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ResultTable } from './ResultTable';
import type { JudgedMaterial, SortConfig } from '../types';

const createMaterial = (overrides: Partial<JudgedMaterial> = {}): JudgedMaterial => ({
  번호: 1,
  담당자명: '홍길동',
  거래처명: '(주)테스트',
  자재코드: 'MAT-001',
  색상: 'RED',
  자재명: '테스트자재',
  규격여부: 'Y',
  현재고량: 100,
  최소재고: 50,
  총발주량: 20,
  날짜별청구량: { '03.31': 10, '04.01': 20 },
  발주방침: '',
  최소발주량: 10,
  리드타임: 3,
  발주단위: 5,
  자재청구량합계: 80,
  예상가용재고: 40,
  안전재고비율: 80.0,
  발주대상여부: true,
  발주사유: ['안전재고 미달'],
  ...overrides,
});

const defaultSortConfig: SortConfig = { column: '번호', direction: 'asc' };

const mockCheckedRows = new Set<string>();
const mockOnCheckRow = vi.fn();

describe('ResultTable', () => {
  it('빈 목록일 때 안내 메시지를 표시한다', () => {
    render(<ResultTable materials={[]} sortConfig={defaultSortConfig} onSort={() => {}} checkedRows={mockCheckedRows} onCheckRow={mockOnCheckRow} />);
    expect(screen.getByText('발주 대상 자재가 없습니다')).toBeInTheDocument();
  });

  it('14개 컬럼 헤더를 모두 렌더링한다', () => {
    render(<ResultTable materials={[createMaterial()]} sortConfig={defaultSortConfig} onSort={() => {}} checkedRows={mockCheckedRows} onCheckRow={mockOnCheckRow} />);
    const expectedHeaders = [
      '번호', '담당자명', '거래처명', '자재코드', '색상', '자재명', '규격여부',
      '현재고량', '최소재고', '총발주량', '자재청구량합계', '예상가용재고', '안전재고비율', '발주사유',
    ];
    expectedHeaders.forEach((header) => {
      expect(screen.getByText(new RegExp(header))).toBeInTheDocument();
    });
  });

  it('자재 데이터의 필수 필드를 렌더링한다', () => {
    const material = createMaterial();
    render(<ResultTable materials={[material]} sortConfig={defaultSortConfig} onSort={() => {}} checkedRows={mockCheckedRows} onCheckRow={mockOnCheckRow} />);

    expect(screen.getByText('홍길동')).toBeInTheDocument();
    expect(screen.getByText('(주)테스트')).toBeInTheDocument();
    expect(screen.getByText('MAT-001')).toBeInTheDocument();
    expect(screen.getByText('테스트자재')).toBeInTheDocument();
  });

  it('안전재고비율이 null이면 "-"로 표시한다', () => {
    const material = createMaterial({ 안전재고비율: null });
    render(<ResultTable materials={[material]} sortConfig={defaultSortConfig} onSort={() => {}} checkedRows={mockCheckedRows} onCheckRow={mockOnCheckRow} />);
    expect(screen.getByText('-')).toBeInTheDocument();
  });

  it('안전재고비율을 XX.XX% 형식으로 표시한다', () => {
    const material = createMaterial({ 안전재고비율: 85.5 });
    render(<ResultTable materials={[material]} sortConfig={defaultSortConfig} onSort={() => {}} checkedRows={mockCheckedRows} onCheckRow={mockOnCheckRow} />);
    expect(screen.getByText('85.50%')).toBeInTheDocument();
  });

  it('발주사유 배열을 쉼표로 구분하여 표시한다', () => {
    const material = createMaterial({ 발주사유: ['안전재고 미달', '예상가용재고 부족'] });
    render(<ResultTable materials={[material]} sortConfig={defaultSortConfig} onSort={() => {}} checkedRows={mockCheckedRows} onCheckRow={mockOnCheckRow} />);
    expect(screen.getByText('안전재고 미달, 예상가용재고 부족')).toBeInTheDocument();
  });

  it('컬럼 헤더 클릭 시 onSort를 호출한다', () => {
    const onSort = vi.fn();
    render(<ResultTable materials={[createMaterial()]} sortConfig={defaultSortConfig} onSort={onSort} checkedRows={mockCheckedRows} onCheckRow={mockOnCheckRow} />);

    fireEvent.click(screen.getByText(/자재코드/));
    expect(onSort).toHaveBeenCalledWith('자재코드');
  });

  it('현재 정렬 컬럼에 방향 표시자를 보여준다', () => {
    const sortConfig: SortConfig = { column: '자재명', direction: 'asc' };
    render(<ResultTable materials={[createMaterial()]} sortConfig={sortConfig} onSort={() => {}} checkedRows={mockCheckedRows} onCheckRow={mockOnCheckRow} />);
    expect(screen.getByText(/자재명.*▲/)).toBeInTheDocument();
  });

  it('내림차순 정렬 시 ▼ 표시자를 보여준다', () => {
    const sortConfig: SortConfig = { column: '자재명', direction: 'desc' };
    render(<ResultTable materials={[createMaterial()]} sortConfig={sortConfig} onSort={() => {}} checkedRows={mockCheckedRows} onCheckRow={mockOnCheckRow} />);
    expect(screen.getByText(/자재명.*▼/)).toBeInTheDocument();
  });
});

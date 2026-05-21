import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SummaryBar } from './SummaryBar';

describe('SummaryBar', () => {
  it('전체 자재 수와 발주 대상 자재 수를 표시한다', () => {
    render(<SummaryBar totalCount={100} orderNeededCount={25} />);

    expect(screen.getByText(/전체 자재:/)).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.getByText(/발주 대상:/)).toBeInTheDocument();
    expect(screen.getByText('25')).toBeInTheDocument();
  });

  it('0건일 때도 정상 표시한다', () => {
    render(<SummaryBar totalCount={0} orderNeededCount={0} />);

    const zeros = screen.getAllByText('0');
    expect(zeros).toHaveLength(2);
  });
});

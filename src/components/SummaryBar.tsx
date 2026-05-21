import React from 'react';

interface SummaryBarProps {
  totalCount: number;
  orderNeededCount: number;
}

export const SummaryBar: React.FC<SummaryBarProps> = ({ totalCount, orderNeededCount }) => {
  return (
    <div
      style={{
        display: 'flex',
        gap: '24px',
        padding: '12px 16px',
        backgroundColor: '#f0f4f8',
        borderRadius: '8px',
        fontSize: '14px',
        color: '#333',
      }}
    >
      <span>전체 자재: <strong>{totalCount}</strong>건</span>
      <span>발주 대상: <strong style={{ color: '#d32f2f' }}>{orderNeededCount}</strong>건</span>
    </div>
  );
};

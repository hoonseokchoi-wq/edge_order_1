import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DownloadButton } from './DownloadButton';
import type { JudgedMaterial } from '../types';

// Mock fileExporter to avoid actual file generation
vi.mock('../utils/fileExporter', () => ({
  exportToCSV: vi.fn(() => new Blob(['csv'], { type: 'text/csv' })),
  exportToXLSX: vi.fn(() => new Blob(['xlsx'], { type: 'application/octet-stream' })),
}));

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
  날짜별청구량: { '03.31': 10 },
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

describe('DownloadButton', () => {
  it('CSV와 XLSX 두 개의 다운로드 버튼을 렌더링한다', () => {
    render(<DownloadButton materials={[createMaterial()]} />);

    expect(screen.getByLabelText('CSV 다운로드')).toBeInTheDocument();
    expect(screen.getByLabelText('XLSX 다운로드')).toBeInTheDocument();
  });

  it('materials가 빈 배열이면 두 버튼 모두 비활성화된다', () => {
    render(<DownloadButton materials={[]} />);

    expect(screen.getByLabelText('CSV 다운로드')).toBeDisabled();
    expect(screen.getByLabelText('XLSX 다운로드')).toBeDisabled();
  });

  it('materials에 데이터가 있으면 두 버튼 모두 활성화된다', () => {
    render(<DownloadButton materials={[createMaterial()]} />);

    expect(screen.getByLabelText('CSV 다운로드')).toBeEnabled();
    expect(screen.getByLabelText('XLSX 다운로드')).toBeEnabled();
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FileUploader } from './FileUploader';

// Mock the logic modules
vi.mock('../logic/excelParser', () => ({
  parseExcelFile: vi.fn(),
  parseMaterials: vi.fn(),
}));

vi.mock('../logic/columnDetector', () => ({
  detectDateColumns: vi.fn(),
}));

vi.mock('../logic/orderJudgementEngine', () => ({
  populateDateQuantities: vi.fn(),
  judgeOrderNeed: vi.fn(),
}));

import { parseExcelFile, parseMaterials } from '../logic/excelParser';
import { detectDateColumns } from '../logic/columnDetector';
import { populateDateQuantities, judgeOrderNeed } from '../logic/orderJudgementEngine';

describe('FileUploader', () => {
  const mockOnFileLoaded = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('드래그 앤 드롭 영역과 파일 입력이 렌더링된다', () => {
    render(<FileUploader onFileLoaded={mockOnFileLoaded} />);

    expect(screen.getByText('엑셀 파일을 드래그하거나 클릭하여 선택하세요')).toBeInTheDocument();
    expect(screen.getByText('지원 형식: .xls, .xlsx')).toBeInTheDocument();
    expect(screen.getByTestId('file-input')).toBeInTheDocument();
  });

  it('.xls/.xlsx 외 파일 업로드 시 오류 메시지를 표시한다', async () => {
    render(<FileUploader onFileLoaded={mockOnFileLoaded} />);

    const input = screen.getByTestId('file-input');
    const invalidFile = new File(['data'], 'test.csv', { type: 'text/csv' });

    fireEvent.change(input, { target: { files: [invalidFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        '지원하지 않는 파일 형식입니다. .xls 또는 .xlsx 파일만 업로드할 수 있습니다.',
      );
    });

    expect(mockOnFileLoaded).not.toHaveBeenCalled();
  });

  it('.pdf 파일도 거부한다', async () => {
    render(<FileUploader onFileLoaded={mockOnFileLoaded} />);

    const input = screen.getByTestId('file-input');
    const pdfFile = new File(['data'], 'report.pdf', { type: 'application/pdf' });

    fireEvent.change(input, { target: { files: [pdfFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });

  it('유효한 .xlsx 파일 업로드 시 파이프라인을 실행하고 콜백을 호출한다', async () => {
    const mockJudged = [
      { 자재코드: 'M001', 발주대상여부: true, 발주사유: ['안전재고 미달'] },
    ];

    vi.mocked(parseExcelFile).mockResolvedValue({ headers: ['자재코드'], rows: [['M001']] });
    vi.mocked(parseMaterials).mockReturnValue([{ 자재코드: 'M001' }] as any);
    vi.mocked(detectDateColumns).mockReturnValue([]);
    vi.mocked(populateDateQuantities).mockReturnValue([{ 자재코드: 'M001' }] as any);
    vi.mocked(judgeOrderNeed).mockReturnValue(mockJudged as any);

    render(<FileUploader onFileLoaded={mockOnFileLoaded} />);

    const input = screen.getByTestId('file-input');
    const validFile = new File(['data'], 'materials.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    fireEvent.change(input, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(mockOnFileLoaded).toHaveBeenCalledWith(mockJudged, 1);
    });

    expect(parseExcelFile).toHaveBeenCalledWith(validFile);
    expect(parseMaterials).toHaveBeenCalled();
    expect(detectDateColumns).toHaveBeenCalledWith(['자재코드']);
    expect(populateDateQuantities).toHaveBeenCalled();
    expect(judgeOrderNeed).toHaveBeenCalled();
  });

  it('파싱 오류 발생 시 오류 메시지를 표시한다', async () => {
    vi.mocked(parseExcelFile).mockRejectedValue(new Error('파일을 읽을 수 없습니다.'));

    render(<FileUploader onFileLoaded={mockOnFileLoaded} />);

    const input = screen.getByTestId('file-input');
    const validFile = new File(['data'], 'broken.xls', {
      type: 'application/vnd.ms-excel',
    });

    fireEvent.change(input, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('파일을 읽을 수 없습니다.');
    });

    expect(mockOnFileLoaded).not.toHaveBeenCalled();
  });

  it('드래그 앤 드롭으로 파일을 처리한다', async () => {
    const mockJudged = [{ 자재코드: 'M002', 발주대상여부: false, 발주사유: [] }];

    vi.mocked(parseExcelFile).mockResolvedValue({ headers: [], rows: [] });
    vi.mocked(parseMaterials).mockReturnValue([] as any);
    vi.mocked(detectDateColumns).mockReturnValue([]);
    vi.mocked(populateDateQuantities).mockReturnValue([] as any);
    vi.mocked(judgeOrderNeed).mockReturnValue(mockJudged as any);

    render(<FileUploader onFileLoaded={mockOnFileLoaded} />);

    const dropZone = screen.getByRole('button');
    const validFile = new File(['data'], 'materials.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    fireEvent.drop(dropZone, {
      dataTransfer: { files: [validFile] },
    });

    await waitFor(() => {
      expect(mockOnFileLoaded).toHaveBeenCalledWith(mockJudged, 1);
    });
  });
});

import React from 'react';
import type { JudgedMaterial } from '../types';
import { exportToCSV, exportToXLSX } from '../utils/fileExporter';

export interface DownloadButtonProps {
  materials: JudgedMaterial[];
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function DownloadButton({ materials }: DownloadButtonProps) {
  const disabled = materials.length === 0;

  const handleCSV = () => {
    const blob = exportToCSV(materials);
    triggerDownload(blob, '발주대상.csv');
  };

  const handleXLSX = () => {
    const blob = exportToXLSX(materials);
    triggerDownload(blob, '발주대상.xlsx');
  };

  const buttonStyle: React.CSSProperties = {
    padding: '8px 16px',
    marginRight: '8px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    backgroundColor: disabled ? '#f0f0f0' : '#fff',
    color: disabled ? '#999' : '#333',
    cursor: disabled ? 'not-allowed' : 'pointer',
    fontSize: '14px',
  };

  return (
    <div style={{ display: 'flex', gap: '8px' }}>
      <button
        onClick={handleCSV}
        disabled={disabled}
        style={buttonStyle}
        aria-label="CSV 다운로드"
      >
        CSV 다운로드
      </button>
      <button
        onClick={handleXLSX}
        disabled={disabled}
        style={buttonStyle}
        aria-label="XLSX 다운로드"
      >
        XLSX 다운로드
      </button>
    </div>
  );
}

import React, { useState, useRef, useCallback } from 'react';
import { parseExcelFile, parseMaterials } from '../logic/excelParser';
import { detectDateColumns } from '../logic/columnDetector';
import { populateDateQuantities } from '../logic/orderJudgementEngine';
import { isValidExcelExtension } from '../utils/numberUtils';
import type { ParsedMaterial } from '../types';

interface FileUploaderProps {
  onFileLoaded: (materials: ParsedMaterial[], totalCount: number) => void;
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    marginBottom: 16,
  },
  dropZone: {
    border: '2px dashed #9b87f5',
    borderRadius: 8,
    padding: '16px 12px',
    textAlign: 'center',
    cursor: 'pointer',
    transition: 'border-color 0.2s, background-color 0.2s',
    backgroundColor: '#f5f3ff',
  },
  dropZoneActive: {
    borderColor: '#7c3aed',
    backgroundColor: '#ede9fe',
  },
  label: {
    fontSize: 14,
    color: '#6b21a8',
    margin: 0,
  },
  hint: {
    fontSize: 12,
    color: '#9333ea',
    marginTop: 4,
    margin: '4px 0 0 0',
  },
  error: {
    marginTop: 8,
    padding: '8px 12px',
    backgroundColor: '#fdecea',
    color: '#b71c1c',
    borderRadius: 6,
    fontSize: 13,
  },
  spinner: {
    marginTop: 8,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    fontSize: 13,
    color: '#6b21a8',
  },
  spinnerIcon: {
    width: 16,
    height: 16,
    border: '2px solid #e9d5ff',
    borderTop: '2px solid #7c3aed',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
};

export function FileUploader({ onFileLoaded }: FileUploaderProps) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(
    async (file: File) => {
      setError(null);

      if (!isValidExcelExtension(file.name)) {
        setError('지원하지 않는 파일 형식입니다. .xls 또는 .xlsx 파일만 업로드할 수 있습니다.');
        return;
      }

      setLoading(true);
      try {
        const data = await parseExcelFile(file);
        const materials = parseMaterials(data);
        const dateColumnIndices = detectDateColumns(data.headers);
        const materialsWithDates = populateDateQuantities(materials, data, dateColumnIndices);
        onFileLoaded(materialsWithDates, materialsWithDates.length);
      } catch (err) {
        const message = err instanceof Error ? err.message : '파일 처리 중 오류가 발생했습니다.';
        setError(message);
        console.error('FileUploader 오류:', err);
      } finally {
        setLoading(false);
      }
    },
    [onFileLoaded],
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        processFile(file);
      }
      // 같은 파일 재선택 허용
      e.target.value = '';
    },
    [processFile],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOver(false);

      const file = e.dataTransfer.files[0];
      if (file) {
        processFile(file);
      }
    },
    [processFile],
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  }, []);

  const handleClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  return (
    <div style={styles.container}>
      <div
        role="button"
        tabIndex={0}
        style={{
          ...styles.dropZone,
          ...(dragOver ? styles.dropZoneActive : {}),
        }}
        onClick={handleClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClick();
          }
        }}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        aria-label="엑셀 파일 업로드 영역"
      >
        <p style={styles.label}>
          엑셀 파일을 드래그하거나 클릭하여 선택하세요
        </p>
        <p style={styles.hint}>지원 형식: .xls, .xlsx</p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xls,.xlsx"
          onChange={handleFileChange}
          style={{ display: 'none' }}
          data-testid="file-input"
        />
      </div>

      {loading && (
        <div style={styles.spinner} role="status" aria-label="파일 처리 중">
          <div style={styles.spinnerIcon} />
          <span>파일을 처리하고 있습니다...</span>
        </div>
      )}

      {error && (
        <div style={styles.error} role="alert">
          {error}
        </div>
      )}

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

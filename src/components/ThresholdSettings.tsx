import React from 'react';

export interface ThresholdConfig {
  안전재고비율기준: number;
  예상가용재고기준: number;
}

interface ThresholdSettingsProps {
  config: ThresholdConfig;
  onChange: (config: ThresholdConfig) => void;
}

export const ThresholdSettings: React.FC<ThresholdSettingsProps> = ({ config, onChange }) => {
  const handleChange = (field: keyof ThresholdConfig, value: string) => {
    const numValue = parseFloat(value);
    if (!isNaN(numValue) && numValue >= 0) {
      onChange({
        ...config,
        [field]: numValue,
      });
    }
  };

  const handleIncrement = (field: keyof ThresholdConfig) => {
    onChange({
      ...config,
      [field]: config[field] + 5,
    });
  };

  const handleDecrement = (field: keyof ThresholdConfig) => {
    const newValue = config[field] - 5;
    if (newValue >= 0) {
      onChange({
        ...config,
        [field]: newValue,
      });
    }
  };

  return (
    <div style={{
      backgroundColor: '#1a1f2e',
      borderRadius: '12px',
      padding: '20px',
      border: '1px solid #2a2f3e',
    }}>
      <h3 style={{
        fontSize: '16px',
        fontWeight: 600,
        color: '#ffffff',
        marginBottom: '16px',
        marginTop: 0,
      }}>
        ⚙️ 발주 기준 설정
      </h3>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
        gap: '16px',
      }}>
        <div>
          <label style={{
            display: 'block',
            fontSize: '13px',
            color: '#8b92a7',
            marginBottom: '8px',
          }}>
            안전재고비율 기준 (%)
          </label>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              onClick={() => handleDecrement('안전재고비율기준')}
              style={{
                padding: '8px 16px',
                backgroundColor: '#2a2f3e',
                border: '1px solid #3a3f4e',
                borderRadius: '6px',
                color: '#ffffff',
                fontSize: '16px',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              −
            </button>
            <input
              type="number"
              min="0"
              step="5"
              value={config.안전재고비율기준}
              onChange={(e) => handleChange('안전재고비율기준', e.target.value)}
              style={{
                flex: 1,
                padding: '8px 12px',
                backgroundColor: '#0f1419',
                border: '1px solid #2a2f3e',
                borderRadius: '6px',
                color: '#ffffff',
                fontSize: '14px',
                textAlign: 'center',
              }}
            />
            <button
              onClick={() => handleIncrement('안전재고비율기준')}
              style={{
                padding: '8px 16px',
                backgroundColor: '#2a2f3e',
                border: '1px solid #3a3f4e',
                borderRadius: '6px',
                color: '#ffffff',
                fontSize: '16px',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              +
            </button>
          </div>
          <div style={{
            fontSize: '12px',
            color: '#6b7280',
            marginTop: '4px',
          }}>
            안전재고비율이 이 값 미만이면 발주 대상
          </div>
        </div>

        <div>
          <label style={{
            display: 'block',
            fontSize: '13px',
            color: '#8b92a7',
            marginBottom: '8px',
          }}>
            예상가용재고 기준
          </label>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              onClick={() => handleDecrement('예상가용재고기준')}
              style={{
                padding: '8px 16px',
                backgroundColor: '#2a2f3e',
                border: '1px solid #3a3f4e',
                borderRadius: '6px',
                color: '#ffffff',
                fontSize: '16px',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              −
            </button>
            <input
              type="number"
              min="0"
              step="5"
              value={config.예상가용재고기준}
              onChange={(e) => handleChange('예상가용재고기준', e.target.value)}
              style={{
                flex: 1,
                padding: '8px 12px',
                backgroundColor: '#0f1419',
                border: '1px solid #2a2f3e',
                borderRadius: '6px',
                color: '#ffffff',
                fontSize: '14px',
                textAlign: 'center',
              }}
            />
            <button
              onClick={() => handleIncrement('예상가용재고기준')}
              style={{
                padding: '8px 16px',
                backgroundColor: '#2a2f3e',
                border: '1px solid #3a3f4e',
                borderRadius: '6px',
                color: '#ffffff',
                fontSize: '16px',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              +
            </button>
          </div>
          <div style={{
            fontSize: '12px',
            color: '#6b7280',
            marginTop: '4px',
          }}>
            예상가용재고가 이 값 미만이면 발주 대상
          </div>
        </div>
      </div>
    </div>
  );
};

import { useState, useMemo, useCallback, useEffect } from 'react';
import { FileUploader, ResultTable, SearchFilter, DownloadButton, ThresholdSettings, WeatherDisplay } from './components';
import { filterMaterials, sortMaterials } from './utils';
import { judgeOrderNeed } from './logic/orderJudgementEngine';
import type { FilterState, SortConfig, ParsedMaterial } from './types';
import type { FilterOptions } from './components/SearchFilter';
import type { ThresholdConfig } from './components/ThresholdSettings';

function App() {
  const [currentTime, setCurrentTime] = useState<string>('');
  const [timeUntilEnd, setTimeUntilEnd] = useState<string>('');
  const [rawMaterials, setRawMaterials] = useState<ParsedMaterial[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filters, setFilters] = useState<FilterState>({
    담당자명: null,
    거래처명: null,
    발주사유: null,
  });
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    column: '번호',
    direction: 'asc',
  });
  const [checkedRows, setCheckedRows] = useState<Set<string>>(new Set());
  const [thresholdConfig, setThresholdConfig] = useState<ThresholdConfig>({
    안전재고비율기준: 100,
    예상가용재고기준: 10,
  });

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const formatted = now.toLocaleString('ko-KR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'long',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
      setCurrentTime(formatted);

      // 퇴근 시간까지 남은 시간 계산 (17:30)
      const endOfDay = new Date();
      endOfDay.setHours(17, 30, 0, 0);
      
      const diff = endOfDay.getTime() - now.getTime();
      
      if (diff > 0) {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        setTimeUntilEnd(`${String(hours).padStart(2, '0')}시간 ${String(minutes).padStart(2, '0')}분`);
      } else {
        setTimeUntilEnd('퇴근 시간이 지났습니다!');
      }
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleFileLoaded = useCallback((materials: ParsedMaterial[], count: number) => {
    setRawMaterials(materials);
    setTotalCount(count);
    setSearchQuery('');
    setFilters({ 담당자명: null, 거래처명: null, 발주사유: null });
    setSortConfig({ column: '번호', direction: 'asc' });
    setCheckedRows(new Set());
  }, []);

  const handleThresholdChange = useCallback((config: ThresholdConfig) => {
    setThresholdConfig(config);
  }, []);

  // threshold 변경 시 자동으로 재계산
  const allMaterials = useMemo(
    () => judgeOrderNeed(
      rawMaterials,
      undefined,
      thresholdConfig.안전재고비율기준,
      thresholdConfig.예상가용재고기준,
    ),
    [rawMaterials, thresholdConfig],
  );

  const orderNeededMaterials = useMemo(
    () => allMaterials.filter((m) => m.발주대상여부 === true),
    [allMaterials],
  );

  const filteredMaterials = useMemo(
    () => filterMaterials(orderNeededMaterials, searchQuery, filters),
    [orderNeededMaterials, searchQuery, filters],
  );

  const sortedMaterials = useMemo(
    () => sortMaterials(filteredMaterials, sortConfig),
    [filteredMaterials, sortConfig],
  );

  const filterOptions = useMemo<FilterOptions>(() => {
    const 담당자Set = new Set<string>();
    const 거래처Set = new Set<string>();
    const 사유Set = new Set<string>();

    for (const m of orderNeededMaterials) {
      if (m.담당자명) 담당자Set.add(m.담당자명);
      if (m.거래처명) 거래처Set.add(m.거래처명);
      for (const reason of m.발주사유) {
        if (reason) 사유Set.add(reason);
      }
    }

    return {
      담당자명: [...담당자Set].sort(),
      거래처명: [...거래처Set].sort(),
      발주사유: [...사유Set].sort(),
    };
  }, [orderNeededMaterials]);

  const handleSort = useCallback((column: string) => {
    setSortConfig((prev) => ({
      column,
      direction: prev.column === column && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  }, []);

  const handleCheckRow = useCallback((materialKey: string) => {
    setCheckedRows((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(materialKey)) {
        newSet.delete(materialKey);
      } else {
        newSet.add(materialKey);
      }
      return newSet;
    });
  }, []);

  const fileLoaded = rawMaterials.length > 0;

  return (
    <div style={{ 
      minHeight: '100vh',
      backgroundColor: '#0f1419',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    }}>
      {/* Header */}
      <div style={{ 
        backgroundColor: '#1a1f2e',
        borderBottom: '1px solid #2a2f3e',
        padding: '16px 32px',
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '12px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '32px',
              height: '32px',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '18px',
            }}>
              📦
            </div>
            <h1 style={{ 
              fontSize: '20px', 
              fontWeight: 600, 
              margin: 0, 
              color: '#ffffff',
              letterSpacing: '-0.5px',
            }}>
              엣지 발주 프로그램
            </h1>
          </div>
          <div style={{ 
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: '6px',
          }}>
            <div style={{
              fontSize: '18px', 
              color: '#8b92a7',
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}>
              <span style={{ fontSize: '22px' }}>🕐</span>
              {currentTime}
            </div>
            <div style={{
              fontSize: '16px',
              color: '#f59e0b',
              fontWeight: 600,
            }}>
              ⏰ 서둘러 퇴근시간이 {timeUntilEnd} 밖에 남지 않았어.
            </div>
          </div>
        </div>
        <WeatherDisplay />
      </div>

      {/* Main Content */}
      <div style={{ 
        maxWidth: '1400px', 
        margin: '0 auto', 
        padding: '24px 32px',
      }}>
        <FileUploader onFileLoaded={handleFileLoaded} />

        {fileLoaded && (
          <>
            {/* Stats Cards */}
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '16px',
              marginBottom: '24px',
            }}>
              <div style={{
                backgroundColor: '#1a1f2e',
                borderRadius: '12px',
                padding: '20px',
                border: '1px solid #2a2f3e',
              }}>
                <div style={{ 
                  fontSize: '13px', 
                  color: '#8b92a7',
                  marginBottom: '8px',
                  fontWeight: 500,
                }}>
                  📊 전체 자재
                </div>
                <div style={{ 
                  fontSize: '28px', 
                  fontWeight: 700, 
                  color: '#ffffff',
                }}>
                  {totalCount}
                </div>
                <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                  건
                </div>
              </div>

              <div style={{
                backgroundColor: '#1a1f2e',
                borderRadius: '12px',
                padding: '20px',
                border: '1px solid #2a2f3e',
              }}>
                <div style={{ 
                  fontSize: '13px', 
                  color: '#8b92a7',
                  marginBottom: '8px',
                  fontWeight: 500,
                }}>
                  🎯 발주 대상
                </div>
                <div style={{ 
                  fontSize: '28px', 
                  fontWeight: 700, 
                  color: '#f59e0b',
                }}>
                  {orderNeededMaterials.length}
                </div>
                <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                  건
                </div>
              </div>

              <div style={{
                backgroundColor: '#1a1f2e',
                borderRadius: '12px',
                padding: '20px',
                border: '1px solid #2a2f3e',
              }}>
                <div style={{ 
                  fontSize: '13px', 
                  color: '#8b92a7',
                  marginBottom: '8px',
                  fontWeight: 500,
                }}>
                  ✅ 선택된 항목
                </div>
                <div style={{ 
                  fontSize: '28px', 
                  fontWeight: 700, 
                  color: '#10b981',
                }}>
                  {checkedRows.size}
                </div>
                <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                  건
                </div>
              </div>

              <div style={{
                backgroundColor: '#1a1f2e',
                borderRadius: '12px',
                padding: '20px',
                border: '1px solid #2a2f3e',
              }}>
                <div style={{ 
                  fontSize: '13px', 
                  color: '#8b92a7',
                  marginBottom: '8px',
                  fontWeight: 500,
                }}>
                  🔍 필터링 결과
                </div>
                <div style={{ 
                  fontSize: '28px', 
                  fontWeight: 700, 
                  color: '#3b82f6',
                }}>
                  {sortedMaterials.length}
                </div>
                <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                  건
                </div>
              </div>
            </div>

            {/* Threshold Settings */}
            <div style={{ marginBottom: '24px' }}>
              <ThresholdSettings config={thresholdConfig} onChange={handleThresholdChange} />
            </div>

            {/* Table Section */}
            <div style={{
              backgroundColor: '#1a1f2e',
              borderRadius: '12px',
              padding: '20px',
              marginBottom: '24px',
              border: '1px solid #2a2f3e',
            }}>
              <ResultTable
                materials={sortedMaterials}
                sortConfig={sortConfig}
                onSort={handleSort}
                checkedRows={checkedRows}
                onCheckRow={handleCheckRow}
              />
            </div>

            {/* Search & Filter Section with Download Buttons */}
            <div style={{
              backgroundColor: '#1a1f2e',
              borderRadius: '12px',
              padding: '20px',
              border: '1px solid #2a2f3e',
            }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '16px',
              }}>
                <div style={{ flex: 1 }}>
                  <SearchFilter
                    onSearchChange={setSearchQuery}
                    onFilterChange={setFilters}
                    filterOptions={filterOptions}
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <DownloadButton materials={sortedMaterials} />
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default App;

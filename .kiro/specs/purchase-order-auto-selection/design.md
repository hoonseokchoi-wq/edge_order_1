# 발주 자동 선정 (Purchase Order Auto-Selection) 설계 문서

## 개요

본 시스템은 자재 관리 담당자가 엑셀 파일(.xls/.xlsx)을 업로드하면, 브라우저에서 파일을 파싱하여 발주가 필요한 품목을 자동으로 선정하는 React + TypeScript 클라이언트 사이드 웹 애플리케이션이다.

핵심 흐름:
1. 엑셀 파일 업로드 → 브라우저에서 파싱
2. 날짜별 청구량 컬럼 자동 인식 (MM.DD 형식, "이전"/"이후" 키워드 제외)
3. 자재별 청구량 합계 계산 및 발주 판별 로직 적용
4. 발주 대상 자재 목록과 발주 사유 표시
5. 결과 테이블 검색, 필터링, 정렬
6. CSV/XLSX 다운로드

### 설계 결정 사항

- **백엔드 없음**: 모든 처리는 브라우저에서 수행. 파일 파싱, 계산, 다운로드 모두 클라이언트 사이드.
- **SheetJS(xlsx)**: 엑셀 파일 파싱 및 XLSX 다운로드에 사용. .xls와 .xlsx 모두 지원하는 가장 널리 쓰이는 라이브러리.
- **상태 관리**: React useState로 충분. 외부 상태 관리 라이브러리 불필요.

---

## 아키텍처

```mermaid
graph TD
    A[사용자] -->|엑셀 파일 업로드| B[FileUploader 컴포넌트]
    B -->|File 객체| C[ExcelParser 모듈]
    C -->|파싱된 자재 데이터| D[ColumnDetector 모듈]
    D -->|날짜 컬럼 인덱스 목록| E[OrderJudgementEngine 모듈]
    E -->|발주 판별 결과| F[App 상태]
    F --> G[SummaryBar 컴포넌트]
    F --> H[ResultTable 컴포넌트]
    F --> I[DownloadButton 컴포넌트]
    F --> J[SearchFilter 컴포넌트]
```

### 모듈 구조

- **UI 레이어**: `FileUploader`, `SummaryBar`, `ResultTable`, `DownloadButton`, `SearchFilter`
- **비즈니스 로직 레이어**: `ExcelParser`, `ColumnDetector`, `OrderJudgementEngine`
- **유틸리티**: `fileExporter` (CSV/XLSX 생성)

UI 컴포넌트와 비즈니스 로직을 분리하여, 로직은 순수 함수로 구현하고 테스트 가능성을 높인다.

---

## 컴포넌트 및 인터페이스

### UI 컴포넌트

#### `App`
- 최상위 컴포넌트. 전체 상태 관리.
- 상태: `materials: JudgedMaterial[]`, `searchQuery: string`, `filters: FilterState`

#### `FileUploader`
- props: `onFileLoaded: (materials: JudgedMaterial[]) => void`
- 파일 선택/드래그 앤 드롭 → 파싱 → 판별 → 콜백 호출
- .xls/.xlsx 외 파일은 오류 메시지 표시
- 로딩 상태 표시

#### `SummaryBar`
- props: `totalCount: number`, `orderNeededCount: number`
- 발주 대상 자재 총 건수 표시

#### `ResultTable`
- props: `materials: JudgedMaterial[]`, `sortConfig: SortConfig`, `onSort: (column: string) => void`
- 발주 대상 자재 목록 테이블 렌더링
- 컬럼 헤더 클릭 시 오름차순/내림차순 정렬 토글
- 표시 컬럼: 번호, 담당자명, 거래처명, 자재코드, 색상, 자재명, 규격여부, 현재고량, 최소재고, 총발주량, 자재청구량합계, 예상가용재고, 안전재고비율, 발주_사유

#### `SearchFilter`
- props: `onSearchChange: (query: string) => void`, `onFilterChange: (filters: FilterState) => void`, `filterOptions: FilterOptions`
- 자재코드/자재명 검색 입력 필드
- 담당자명, 거래처명, 발주_사유 기준 필터 드롭다운

#### `DownloadButton`
- props: `materials: JudgedMaterial[]`
- 현재 표시된 데이터를 CSV 또는 XLSX로 다운로드
- 데이터 없으면 비활성화

### 비즈니스 로직 모듈

#### `ExcelParser`
```typescript
parseExcelFile(file: File): Promise<ParsedExcelData>
```
- SheetJS로 파일 읽기. 첫 번째 시트(Sheet1)의 헤더 행과 데이터 행을 반환.
- 필수 컬럼(자재코드, 자재명, 현재고량, 최소재고, 담당자명, 거래처명) 존재 여부 검증.
- col 1 (항상 "0") 무시.
- 숫자 컬럼의 빈 셀/비숫자 값은 0으로 처리.

#### `ColumnDetector`
```typescript
detectDateColumns(headers: string[]): number[]
```
- 헤더 배열에서 MM.DD 형식(정규식 `^\d{2}\.\d{2}$`)에 정확히 일치하는 컬럼 인덱스를 반환.
- "이전"/"이후" 키워드 포함 컬럼 제외.

#### `OrderJudgementEngine`
```typescript
judgeOrderNeed(materials: ParsedMaterial[], dateColumnIndices: number[]): JudgedMaterial[]
```
- 각 자재의 자재청구량합계 계산 (날짜별 청구량 컬럼 값의 합)
- 발주 판별 로직 적용:
  1. 자재청구량합계 < 1 → 판별 대상 제외
  2. 안전재고비율 = (현재고량 + 총발주량 - 자재청구량합계) / 최소재고 × 100
  3. 예상가용재고 = 현재고량 + 총발주량 - 자재청구량합계
  4. 발주대상 = (자재청구량합계 >= 1) AND (안전재고비율 < 100% OR 예상가용재고 < 10)
  5. 최소재고가 0이면 안전재고비율 조건 미적용, 예상가용재고 조건만 판별
- 발주 사유 부여: "안전재고 미달", "예상가용재고 부족" (복수 가능)

#### `fileExporter`
```typescript
exportToCSV(materials: JudgedMaterial[]): Blob
exportToXLSX(materials: JudgedMaterial[]): Blob
```

---

## 데이터 모델

```typescript
/** 엑셀 파싱 결과 */
interface ParsedExcelData {
  headers: string[];
  rows: (string | number | null)[][];
}

/** 파싱된 자재 데이터 */
interface ParsedMaterial {
  번호: number;
  담당자명: string;
  거래처명: string;
  자재코드: string;
  색상: string;
  자재명: string;
  규격여부: string;
  현재고량: number;
  최소재고: number;
  총발주량: number;
  날짜별청구량: Record<string, number>;  // { "03.31": 0, "04.01": 64, ... }
  발주방침: string;
  최소발주량: number;
  리드타임: number;
  발주단위: number;
}

/** 발주 판별 완료된 자재 */
interface JudgedMaterial extends ParsedMaterial {
  자재청구량합계: number;
  예상가용재고: number;
  안전재고비율: number | null;  // 최소재고가 0이면 null
  발주대상여부: boolean;
  발주사유: string[];  // ["안전재고 미달", "예상가용재고 부족"]
}

/** 필터 상태 */
interface FilterState {
  담당자명: string | null;
  거래처명: string | null;
  발주사유: string | null;
}

/** 정렬 설정 */
interface SortConfig {
  column: string;
  direction: 'asc' | 'desc';
}
```

### 컬럼 매핑 (샘플 파일 기준)

| 필드 | 엑셀 헤더명 | 인덱스 (0-based) |
|------|-------------|------------------|
| 번호 | 번호 | 0 |
| 담당자명 | 담당자명 | 2 |
| 거래처명 | 거래처명 | 3 |
| 자재코드 | 자재코드 | 4 |
| 색상 | 색상▲ | 5 |
| 자재명 | 자재명 | 6 |
| 규격여부 | 규격여부 | 10 |
| 현재고량 | 현재고량 | 11 |
| 최소재고 | 최소재고 | 12 |
| 총발주량 | 총발주량 | 13 |
| 발주방침 | 발주방침 | 74 |
| 최소발주량 | 최소발주량 | 60 |
| 리드타임 | 리드타임 | 61 |
| 발주단위 | 발주단위 | 66 |
| 날짜별 청구량 | 03.31 ~ 04.30 | 21~51 (MM.DD 형식만) |

### 발주 판별 규칙 (requirements.md 요구사항 3 기준)

```
발주대상 =
  (자재청구량합계 >= 1)
  AND (
    (안전재고비율 < 100%)   -- 조건 2: (현재고량 + 총발주량 - 자재청구량합계) / 최소재고 < 1.0
    OR
    (예상가용재고 < 10)     -- 조건 3: 현재고량 + 총발주량 - 자재청구량합계 < 10
  )

예외: 최소재고 == 0 → 안전재고비율 조건 미적용, 예상가용재고 조건만 판별
```


---

## 정확성 속성 (Correctness Properties)

*속성(property)이란 시스템의 모든 유효한 실행에서 참이어야 하는 특성 또는 동작이다. 속성은 사람이 읽을 수 있는 명세와 기계가 검증할 수 있는 정확성 보장 사이의 다리 역할을 한다.*

### Property 1: 날짜 컬럼 인식 정확성

*For any* 헤더 배열에서, `detectDateColumns` 함수가 반환하는 인덱스의 해당 헤더 값은 반드시 (a) MM.DD 형식(정규식 `^\d{2}\.\d{2}$`)과 일치하며, (b) "이전" 또는 "이후" 키워드를 포함하지 않아야 한다. 또한 이 두 조건을 모두 만족하는 모든 헤더의 인덱스가 반환되어야 한다.

**Validates: 요구사항 2 인수조건 4, 5**

### Property 2: 잘못된 파일 확장자 거부

*For any* 파일명에서, 확장자가 `.xls` 또는 `.xlsx`가 아닌 경우 파일 유효성 검사 함수는 반드시 거부(false)를 반환해야 하며, `.xls` 또는 `.xlsx`인 경우 반드시 허용(true)을 반환해야 한다.

**Validates: 요구사항 1 인수조건 2**

### Property 3: 청구량 합계 계산 정확성

*For any* 자재 데이터와 날짜 컬럼 인덱스 목록에서, 계산된 자재청구량합계는 해당 인덱스 위치의 셀 값(null/빈 값은 0으로 처리)을 모두 더한 값과 동일해야 한다.

**Validates: 요구사항 3 인수조건 1**

### Property 4: 발주 판별 규칙 정확성

*For any* (자재청구량합계, 현재고량, 총발주량, 최소재고) 조합에서:
- 자재청구량합계 < 1이면 발주대상여부는 false
- 자재청구량합계 >= 1이고 최소재고 > 0일 때: (현재고량 + 총발주량 - 자재청구량합계) / 최소재고 < 1.0 이면 발주사유에 "안전재고 미달" 포함
- 자재청구량합계 >= 1일 때: (현재고량 + 총발주량 - 자재청구량합계) < 10 이면 발주사유에 "예상가용재고 부족" 포함
- 최소재고 == 0이면 안전재고비율 조건 미적용
- 발주대상여부는 발주사유가 1개 이상일 때 true

**Validates: 요구사항 3 인수조건 2, 3, 4, 5, 6, 7**

### Property 5: 예상가용재고 계산 정확성

*For any* 자재에서, 예상가용재고는 반드시 `현재고량 + 총발주량 - 자재청구량합계`와 동일해야 하며, 현재고량/총발주량이 빈 값인 경우 0으로 처리되어야 한다.

**Validates: 요구사항 3 인수조건 3, 5**

### Property 6: 안전재고비율 계산 정확성

*For any* 자재에서, 최소재고 > 0이면 안전재고비율은 `(현재고량 + 총발주량 - 자재청구량합계) / 최소재고 × 100`과 동일해야 하며, 최소재고 == 0이면 안전재고비율은 null이어야 한다.

**Validates: 요구사항 3 인수조건 3, 7**

### Property 7: 검색 필터링 정확성

*For any* 자재 목록과 검색어에서, 검색 결과에 포함된 모든 자재의 자재코드 또는 자재명에는 검색어가 포함되어야 하며, 검색어가 포함된 모든 자재가 결과에 있어야 한다.

**Validates: 요구사항 5 인수조건 1, 2**

### Property 8: 컬럼 정렬 정확성

*For any* 자재 목록과 정렬 컬럼/방향에서, 정렬 후 인접한 두 자재 i, i+1에 대해 오름차순이면 `items[i][column] <= items[i+1][column]`, 내림차순이면 `items[i][column] >= items[i+1][column]`이어야 한다.

**Validates: 요구사항 5 인수조건 4**

### Property 9: CSV/XLSX 내보내기 라운드트립

*For any* 발주 대상 자재 목록에서, 내보낸 후 다시 파싱하면 원본 자재의 모든 표시 필드(번호, 담당자명, 거래처명, 자재코드, 색상, 자재명, 규격여부, 현재고량, 최소재고, 총발주량, 자재청구량합계, 예상가용재고, 안전재고비율, 발주사유)가 보존되어야 한다.

**Validates: 요구사항 6 인수조건 2, 3 / 요구사항 7**

### Property 10: 빈 셀 처리 일관성

*For any* 숫자 컬럼 값에서, null, undefined, 빈 문자열, 비숫자 문자열은 모두 0으로 변환되어야 한다. 유효한 숫자 값은 원래 값을 유지해야 한다.

**Validates: 요구사항 2 인수조건 6, 8**

---

## 오류 처리

| 오류 상황 | 처리 방법 |
|-----------|-----------|
| 지원하지 않는 파일 형식 | 오류 메시지 표시, 업로드 거부 |
| 파일 파싱 실패 | 오류 메시지 표시 ("파일을 읽을 수 없습니다") |
| 헤더에 날짜 컬럼 없음 | 경고 메시지 표시 ("날짜 컬럼을 찾을 수 없습니다") |
| 빈 파일 (데이터 행 없음) | 경고 메시지 표시 ("데이터가 없습니다") |
| 숫자가 아닌 셀 값 | 0으로 처리 (NaN 방지) |

모든 오류는 사용자에게 한국어 메시지로 표시하며, 콘솔에 상세 오류 정보를 기록한다.

---

## 테스트 전략

### 단위 테스트 (Unit Tests)

특정 예시와 엣지 케이스를 검증한다:

- **ExcelParser**: 샘플 .xls 파일 파싱 결과 확인 (요구사항 2 인수조건 1)
- **ColumnDetector**: "이전"/"이후" 키워드 포함 컬럼 제외 확인 (요구사항 2 인수조건 4, 5)
- **필수 컬럼 검증**: 필수 컬럼 누락 시 오류 메시지 확인 (요구사항 2 인수조건 2, 3)
- **빈 셀 처리**: null, undefined, 빈 문자열이 0으로 변환되는지 확인 (요구사항 2 인수조건 6)
- **발주 판별**: 샘플 데이터 기준 발주 대상 자재 정확성 확인 (요구사항 3)
- **최소재고 0 처리**: 최소재고가 0일 때 안전재고비율 조건 미적용 확인 (요구사항 3 인수조건 7)
- **결과 테이블 필드**: 렌더링 시 모든 필수 필드 포함 확인 (요구사항 4 인수조건 2)
- **다운로드 버튼 비활성화**: 빈 목록일 때 비활성화 확인 (요구사항 6 인수조건 4)

### 속성 기반 테스트 (Property-Based Tests)

`fast-check` 라이브러리를 사용하여 각 정확성 속성을 검증한다. 각 테스트는 최소 100회 반복 실행한다.

| 테스트 | 속성 | 태그 |
|--------|------|------|
| 날짜 컬럼 인식 | Property 1 | Feature: purchase-order-auto-selection, Property 1: 날짜 컬럼 인식 정확성 |
| 파일 확장자 검증 | Property 2 | Feature: purchase-order-auto-selection, Property 2: 잘못된 파일 확장자 거부 |
| 청구량 합계 계산 | Property 3 | Feature: purchase-order-auto-selection, Property 3: 청구량 합계 계산 정확성 |
| 발주 판별 규칙 | Property 4 | Feature: purchase-order-auto-selection, Property 4: 발주 판별 규칙 정확성 |
| 예상가용재고 계산 | Property 5 | Feature: purchase-order-auto-selection, Property 5: 예상가용재고 계산 정확성 |
| 안전재고비율 계산 | Property 6 | Feature: purchase-order-auto-selection, Property 6: 안전재고비율 계산 정확성 |
| 검색 필터링 | Property 7 | Feature: purchase-order-auto-selection, Property 7: 검색 필터링 정확성 |
| 컬럼 정렬 | Property 8 | Feature: purchase-order-auto-selection, Property 8: 컬럼 정렬 정확성 |
| CSV/XLSX 라운드트립 | Property 9 | Feature: purchase-order-auto-selection, Property 9: CSV/XLSX 내보내기 라운드트립 |
| 빈 셀 처리 | Property 10 | Feature: purchase-order-auto-selection, Property 10: 빈 셀 처리 일관성 |

### 테스트 도구

- **테스트 프레임워크**: Vitest
- **속성 기반 테스트**: fast-check
- **컴포넌트 테스트**: React Testing Library (단위 테스트용)

### 테스트 구성 규칙

- 각 속성 기반 테스트는 설계 문서의 속성 번호를 주석으로 참조해야 한다
- 태그 형식: `Feature: purchase-order-auto-selection, Property {번호}: {속성명}`
- 각 정확성 속성은 하나의 속성 기반 테스트로 구현해야 한다
- 속성 기반 테스트는 최소 100회 반복 실행해야 한다
- 단위 테스트는 특정 예시, 엣지 케이스, 오류 조건에 집중한다

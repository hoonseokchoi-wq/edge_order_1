# 구현 계획: 발주 자동 선정 (Purchase Order Auto-Selection)

## 개요

React + TypeScript 클라이언트 사이드 웹 앱으로, 엑셀 파일을 업로드하면 발주 필요 품목을 자동 선정하는 시스템을 구현한다. 비즈니스 로직(순수 함수)을 먼저 구현하고, UI 컴포넌트를 연결한 뒤, 내보내기 기능을 추가하는 순서로 진행한다.

## Tasks

- [x] 1. 프로젝트 구조 및 타입 정의
  - [x] 1.1 프로젝트 초기 설정 및 디렉토리 구조 생성
    - `src/types/`, `src/logic/`, `src/components/`, `src/utils/` 디렉토리 생성
    - SheetJS(`xlsx`), Vitest, fast-check, React Testing Library 의존성 추가
    - Vitest 설정 파일 작성
    - _Requirements: 전체_
  - [x] 1.2 데이터 모델 및 타입 정의 (`src/types/index.ts`)
    - `ParsedExcelData`, `ParsedMaterial`, `JudgedMaterial`, `FilterState`, `SortConfig` 인터페이스 정의
    - 설계 문서의 데이터 모델 섹션 그대로 구현
    - _Requirements: 요구사항 2, 3, 4_

- [x] 2. 엑셀 파싱 및 컬럼 인식 로직
  - [x] 2.1 유틸리티 함수 구현 (`src/utils/numberUtils.ts`)
    - `toSafeNumber(value): number` — null, undefined, 빈 문자열, 비숫자 문자열을 0으로 변환하는 함수
    - `isValidExcelExtension(filename): boolean` — .xls/.xlsx 확장자 검증 함수
    - _Requirements: 요구사항 1 인수조건 2, 요구사항 2 인수조건 6, 8_
  - [x] 2.2 속성 테스트: 빈 셀 처리 일관성
    - **Property 10: 빈 셀 처리 일관성**
    - **Validates: 요구사항 2 인수조건 6, 8**
  - [x] 2.3 속성 테스트: 파일 확장자 검증
    - **Property 2: 잘못된 파일 확장자 거부**
    - **Validates: 요구사항 1 인수조건 2**
  - [x] 2.4 ColumnDetector 구현 (`src/logic/columnDetector.ts`)
    - `detectDateColumns(headers: string[]): number[]` 함수 구현
    - MM.DD 형식 정규식 매칭, "이전"/"이후" 키워드 포함 컬럼 제외
    - _Requirements: 요구사항 2 인수조건 4, 5_
  - [x] 2.5 속성 테스트: 날짜 컬럼 인식 정확성
    - **Property 1: 날짜 컬럼 인식 정확성**
    - **Validates: 요구사항 2 인수조건 4, 5**
  - [x] 2.6 ExcelParser 구현 (`src/logic/excelParser.ts`)
    - `parseExcelFile(file: File): Promise<ParsedExcelData>` 함수 구현
    - SheetJS로 .xls/.xlsx 파일 읽기, 첫 번째 시트 헤더/데이터 행 반환
    - 필수 컬럼(자재코드, 자재명, 현재고량, 최소재고, 담당자명, 거래처명) 존재 여부 검증
    - 숫자 컬럼 빈 셀/비숫자 값은 `toSafeNumber`로 0 처리
    - _Requirements: 요구사항 2 인수조건 1, 2, 3, 6, 8_
  - [x] 2.7 단위 테스트: ExcelParser 및 ColumnDetector
    - 샘플 데이터 기반 파싱 결과 검증
    - 필수 컬럼 누락 시 오류 발생 확인
    - "이전"/"이후" 키워드 포함 컬럼 제외 확인
    - _Requirements: 요구사항 2 인수조건 1, 2, 3, 4, 5_

- [x] 3. 발주 판별 엔진
  - [x] 3.1 OrderJudgementEngine 구현 (`src/logic/orderJudgementEngine.ts`)
    - `judgeOrderNeed(materials: ParsedMaterial[], dateColumnIndices: number[]): JudgedMaterial[]` 함수 구현
    - 자재청구량합계 계산 (날짜별 청구량 합산)
    - 예상가용재고 = 현재고량 + 총발주량 - 자재청구량합계
    - 안전재고비율 = (현재고량 + 총발주량 - 자재청구량합계) / 최소재고 × 100 (최소재고 0이면 null)
    - 발주대상 판별: 자재청구량합계 >= 1 AND (안전재고비율 < 100% OR 예상가용재고 < 10)
    - 최소재고 == 0이면 안전재고비율 조건 미적용
    - 발주사유 배열 생성: "안전재고 미달", "예상가용재고 부족"
    - _Requirements: 요구사항 3 인수조건 1, 2, 3, 4, 5, 6, 7_
  - [x] 3.2 속성 테스트: 청구량 합계 계산 정확성
    - **Property 3: 청구량 합계 계산 정확성**
    - **Validates: 요구사항 3 인수조건 1**
  - [x] 3.3 속성 테스트: 예상가용재고 계산 정확성
    - **Property 5: 예상가용재고 계산 정확성**
    - **Validates: 요구사항 3 인수조건 3, 5**
  - [x] 3.4 속성 테스트: 안전재고비율 계산 정확성
    - **Property 6: 안전재고비율 계산 정확성**
    - **Validates: 요구사항 3 인수조건 3, 7**
  - [x] 3.5 속성 테스트: 발주 판별 규칙 정확성
    - **Property 4: 발주 판별 규칙 정확성**
    - **Validates: 요구사항 3 인수조건 2, 3, 4, 5, 6, 7**
  - [x] 3.6 단위 테스트: 발주 판별 엣지 케이스
    - 최소재고 0일 때 안전재고비율 조건 미적용 확인
    - 자재청구량합계 < 1일 때 판별 대상 제외 확인
    - 복수 발주사유 동시 부여 확인
    - _Requirements: 요구사항 3 인수조건 2, 6, 7_

- [x] 4. 체크포인트 - 비즈니스 로직 검증
  - 모든 테스트가 통과하는지 확인하고, 문제가 있으면 사용자에게 질문한다.

- [x] 5. 검색, 필터링, 정렬 유틸리티
  - [x] 5.1 검색/필터/정렬 유틸리티 구현 (`src/utils/filterUtils.ts`)
    - `filterMaterials(materials, searchQuery, filters): JudgedMaterial[]` — 자재코드/자재명 검색 + 담당자명/거래처명/발주사유 필터
    - `sortMaterials(materials, sortConfig): JudgedMaterial[]` — 컬럼 기준 오름차순/내림차순 정렬
    - _Requirements: 요구사항 5 인수조건 1, 2, 3, 4_
  - [x] 5.2 속성 테스트: 검색 필터링 정확성
    - **Property 7: 검색 필터링 정확성**
    - **Validates: 요구사항 5 인수조건 1, 2**
  - [x] 5.3 속성 테스트: 컬럼 정렬 정확성
    - **Property 8: 컬럼 정렬 정확성**
    - **Validates: 요구사항 5 인수조건 4**

- [x] 6. 내보내기 기능
  - [x] 6.1 fileExporter 구현 (`src/utils/fileExporter.ts`)
    - `exportToCSV(materials: JudgedMaterial[]): Blob` — CSV 파일 생성
    - `exportToXLSX(materials: JudgedMaterial[]): Blob` — SheetJS로 XLSX 파일 생성
    - 표시 컬럼: 번호, 담당자명, 거래처명, 자재코드, 색상, 자재명, 규격여부, 현재고량, 최소재고, 총발주량, 자재청구량합계, 예상가용재고, 안전재고비율, 발주사유
    - _Requirements: 요구사항 6 인수조건 1, 2, 3 / 요구사항 7_
  - [x] 6.2 속성 테스트: CSV/XLSX 내보내기 라운드트립
    - **Property 9: CSV/XLSX 내보내기 라운드트립**
    - **Validates: 요구사항 6 인수조건 2, 3 / 요구사항 7**

- [x] 7. UI 컴포넌트 구현
  - [x] 7.1 FileUploader 컴포넌트 구현 (`src/components/FileUploader.tsx`)
    - 파일 선택 및 드래그 앤 드롭 지원
    - .xls/.xlsx 외 파일 업로드 시 오류 메시지 표시
    - 로딩 상태 표시 (파싱 중 스피너)
    - 파일 업로드 → ExcelParser → ColumnDetector → OrderJudgementEngine 파이프라인 실행
    - _Requirements: 요구사항 1 인수조건 1, 2, 3, 4_
  - [x] 7.2 SummaryBar 컴포넌트 구현 (`src/components/SummaryBar.tsx`)
    - 전체 자재 수, 발주 대상 자재 수 표시
    - _Requirements: 요구사항 4 인수조건 1_
  - [x] 7.3 ResultTable 컴포넌트 구현 (`src/components/ResultTable.tsx`)
    - 발주 대상 자재 목록 테이블 렌더링
    - 표시 컬럼: 번호, 담당자명, 거래처명, 자재코드, 색상, 자재명, 규격여부, 현재고량, 최소재고, 총발주량, 자재청구량합계, 예상가용재고, 안전재고비율, 발주사유
    - 컬럼 헤더 클릭 시 오름차순/내림차순 정렬 토글
    - _Requirements: 요구사항 4 인수조건 2, 3 / 요구사항 5 인수조건 4_
  - [x] 7.4 SearchFilter 컴포넌트 구현 (`src/components/SearchFilter.tsx`)
    - 자재코드/자재명 검색 입력 필드
    - 담당자명, 거래처명, 발주사유 기준 필터 드롭다운
    - _Requirements: 요구사항 5 인수조건 1, 2, 3_
  - [x] 7.5 DownloadButton 컴포넌트 구현 (`src/components/DownloadButton.tsx`)
    - CSV/XLSX 다운로드 버튼
    - 데이터 없으면 비활성화
    - _Requirements: 요구사항 6 인수조건 1, 4_
  - [x] 7.6 단위 테스트: UI 컴포넌트
    - ResultTable 필수 필드 렌더링 확인
    - DownloadButton 빈 목록 시 비활성화 확인
    - FileUploader 잘못된 파일 형식 오류 메시지 확인
    - _Requirements: 요구사항 1 인수조건 2, 요구사항 4 인수조건 2, 요구사항 6 인수조건 4_

- [x] 8. App 통합 및 연결
  - [x] 8.1 App 컴포넌트 구현 (`src/App.tsx`)
    - 전체 상태 관리: `materials`, `searchQuery`, `filters`, `sortConfig`
    - FileUploader → 파싱/판별 결과를 상태에 저장
    - SearchFilter → 검색/필터 상태 업데이트
    - ResultTable → 필터링/정렬된 발주 대상 자재 표시
    - SummaryBar → 전체/발주대상 건수 표시
    - DownloadButton → 현재 표시된 데이터 내보내기
    - 오류 메시지 한국어 표시
    - _Requirements: 전체_

- [x] 9. 최종 체크포인트 - 전체 통합 검증
  - 모든 테스트가 통과하는지 확인하고, 문제가 있으면 사용자에게 질문한다.

## Notes

- `*` 표시된 태스크는 선택 사항이며, 빠른 MVP를 위해 건너뛸 수 있다
- 각 태스크는 특정 요구사항을 참조하여 추적 가능성을 보장한다
- 체크포인트에서 점진적 검증을 수행한다
- 속성 테스트는 보편적 정확성 속성을 검증하고, 단위 테스트는 특정 예시와 엣지 케이스를 검증한다
- 비즈니스 로직은 순수 함수로 구현하여 UI와 분리한다

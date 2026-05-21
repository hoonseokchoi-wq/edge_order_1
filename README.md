# 엣지 발주 프로그램

엑셀 파일을 업로드하여 발주가 필요한 자재를 자동으로 선정해주는 프로그램입니다.

## 주요 기능

- 엑셀 파일(.xls/.xlsx) 업로드 및 자동 분석
- 안전재고 기준과 예상가용재고 기준 설정 (실시간 재계산)
- 발주 필요 자재 자동 선정 (D+1 청구량 기준)
- 컬럼 순서가 달라도 헤더명 기반으로 자동 매핑
- 검색, 필터링, 정렬 기능
- CSV / XLSX 다운로드
- 원주, 충주 지역 실시간 날씨 표시
- 퇴근 시간 카운트다운

## 사용 방법

### 웹 버전 (브라우저)

GitHub Pages 주소로 접속하면 별도 설치 없이 바로 사용할 수 있습니다.

### Windows EXE 버전

[Releases](../../releases) 페이지에서 최신 버전의 `.exe` 파일을 다운로드하여 실행하세요.

## 개발자용

### 로컬 실행

```bash
npm install
npm run dev
```

http://localhost:5173/ 로 접속하세요.

### EXE 빌드

```bash
npm run electron:build
```

`release/` 폴더에 `.exe` 파일이 생성됩니다.

### 테스트

```bash
npm test
```

## 기술 스택

- React 18 + TypeScript
- Vite
- Electron (EXE 빌드)
- Vitest + fast-check (Property-Based Testing)
- xlsx (엑셀 파싱)

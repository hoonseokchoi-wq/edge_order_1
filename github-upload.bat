@echo off
chcp 65001 >nul
echo ========================================
echo   GitHub 업로드 스크립트
echo ========================================
echo.
echo 사용 전에 GitHub에서 저장소를 먼저 만들어주세요.
echo.
set /p REPO_URL="GitHub 저장소 주소를 붙여넣으세요 (예: https://github.com/사용자명/저장소이름.git): "
echo.

echo [1/6] Git 저장소 초기화 중...
git init

echo [2/6] 기본 브랜치를 main으로 설정...
git branch -M main

echo [3/6] 모든 파일 추가 중...
git add .

echo [4/6] 첫 커밋 생성 중...
git commit -m "Initial commit: 엣지 발주 프로그램"

echo [5/6] 원격 저장소 연결 중...
git remote add origin %REPO_URL%

echo [6/6] GitHub에 업로드 중...
git push -u origin main

echo.
echo ========================================
echo   완료! GitHub 저장소를 확인해주세요.
echo ========================================
pause

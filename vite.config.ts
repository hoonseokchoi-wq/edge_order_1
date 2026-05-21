import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 환경에 따른 base path 설정
  // - GitHub Pages 배포 시: VITE_BASE_PATH 환경 변수 (예: /repo-name/)
  // - Electron(EXE) 빌드 / 로컬 개발: './' (상대 경로)
  base: process.env.VITE_BASE_PATH ?? './',
});

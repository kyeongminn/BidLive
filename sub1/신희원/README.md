# MeetFlow

신희원 반응형 단일 페이지 애플리케이션입니다. 회의 목록 검색, 카테고리 필터, 상세 정보 확인, 참여 신청 상태 변경을 한 화면에서 처리합니다.

## 프로젝트 구조

```text
신희원/
├── backend/    # Spring Boot API 서버
└── frontend/   # Vue 3 + Vite SPA
```

## 실행 방법

```bash
cd frontend
npm install
npm run dev
```

개발 서버 기본 주소는 `http://localhost:8084`입니다.

백엔드는 Java 11 환경에서 실행합니다.

```bash
cd backend
./gradlew bootRun
```

프론트엔드를 백엔드 정적 리소스로 빌드하려면 다음 명령을 실행합니다.

```bash
cd frontend
npm run build
```

빌드 결과는 `backend/src/main/resources/dist`에 생성됩니다.

## 구현 범위

- Vue 3 Composition API 기반 SPA
- Spring Boot 기반 백엔드 구조 포함
- 데스크톱 사이드 내비게이션과 모바일 하단 내비게이션
- 회의 검색 및 카테고리 필터
- 선택한 회의 상세 패널
- 참여 신청 상태 반영
- 980px, 560px 기준 반응형 레이아웃

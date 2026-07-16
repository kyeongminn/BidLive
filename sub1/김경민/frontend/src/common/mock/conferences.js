const conferences = [
  { id: 1, title: "SSAFY 공통 프로젝트 회의", description: "공통 프로젝트 주제 선정 및 역할 분담을 위한 정기 회의입니다. 기획서 리뷰와 일정 조율을 진행합니다.", categoryName: "업무", ownerName: "홍길동", participantCount: 5, isActive: true, callStartTime: "2026-07-15 09:00" },
  { id: 2, title: "알고리즘 스터디", description: "매주 화요일 알고리즘 문제 풀이 스터디입니다. 이번 주 주제는 그래프 탐색(BFS/DFS)입니다.", categoryName: "교육", ownerName: "김철수", participantCount: 8, isActive: true, callStartTime: "2026-07-15 10:00" },
  { id: 3, title: "Vue3 심화 학습방", description: "Composition API, Vuex, Vue Router를 함께 학습하는 방입니다. 실습 위주로 진행합니다.", categoryName: "교육", ownerName: "이영희", participantCount: 4, isActive: true, callStartTime: "2026-07-15 11:00" },
  { id: 4, title: "백엔드 API 설계 논의", description: "JWT 인증과 ORM 기반 API 설계에 대해 논의합니다. Swagger 명세 작성 방식도 함께 정합니다.", categoryName: "업무", ownerName: "박민수", participantCount: 3, isActive: true, callStartTime: "2026-07-15 13:00" },
  { id: 5, title: "점심 같이 먹어요", description: "역삼 멀티캠퍼스 근처 맛집 탐방 모임입니다. 부담 없이 들어오세요!", categoryName: "기타", ownerName: "최지우", participantCount: 6, isActive: true, callStartTime: "2026-07-15 12:00" },
  { id: 6, title: "WebRTC 화상회의 기술 세미나", description: "Kurento 미디어 서버와 WebRTC 시그널링 구조에 대한 세미나입니다.", categoryName: "교육", ownerName: "홍길동", participantCount: 12, isActive: true, callStartTime: "2026-07-15 14:00" },
  { id: 7, title: "팀 데일리 스크럼", description: "매일 오전 진행하는 데일리 스크럼입니다. 어제 한 일, 오늘 할 일, 이슈를 공유합니다.", categoryName: "업무", ownerName: "김철수", participantCount: 7, isActive: true, callStartTime: "2026-07-15 09:30" },
  { id: 8, title: "CS 면접 대비 모의면접", description: "운영체제, 네트워크, 데이터베이스 위주로 모의 기술 면접을 진행합니다.", categoryName: "교육", ownerName: "이영희", participantCount: 5, isActive: true, callStartTime: "2026-07-15 15:00" },
  { id: 9, title: "UI/UX 디자인 리뷰", description: "피그마 시안 리뷰 및 컴포넌트 스타일 가이드 논의를 진행합니다.", categoryName: "업무", ownerName: "박민수", participantCount: 4, isActive: true, callStartTime: "2026-07-15 16:00" },
  { id: 10, title: "보드게임 온라인 모임", description: "온라인으로 즐길 수 있는 보드게임을 함께 하는 친목 방입니다.", categoryName: "기타", ownerName: "최지우", participantCount: 9, isActive: true, callStartTime: "2026-07-15 19:00" },
  { id: 11, title: "Spring Boot JPA 스터디", description: "Entity 설계, Repository, QueryDSL 활용법을 학습합니다.", categoryName: "교육", ownerName: "홍길동", participantCount: 6, isActive: true, callStartTime: "2026-07-15 17:00" },
  { id: 12, title: "프로젝트 중간 발표 리허설", description: "중간 발표 자료 점검 및 발표 리허설을 진행하는 방입니다.", categoryName: "업무", ownerName: "김철수", participantCount: 10, isActive: true, callStartTime: "2026-07-15 18:00" },
  { id: 13, title: "영어 회화 연습방", description: "매일 30분씩 자유 주제로 영어 회화를 연습합니다. 초보 환영!", categoryName: "기타", ownerName: "이영희", participantCount: 3, isActive: true, callStartTime: "2026-07-15 20:00" },
  { id: 14, title: "Git 협업 워크숍", description: "브랜치 전략, 커밋 컨벤션, PR 리뷰 프로세스를 실습합니다.", categoryName: "교육", ownerName: "박민수", participantCount: 8, isActive: true, callStartTime: "2026-07-15 10:30" },
  { id: 15, title: "DB 모델링 회의", description: "공통 프로젝트 ERD 설계 및 테이블 정규화 논의를 진행합니다.", categoryName: "업무", ownerName: "최지우", participantCount: 5, isActive: true, callStartTime: "2026-07-15 11:30" },
  { id: 16, title: "독서 토론 모임", description: "이번 달의 책 '클린 코드'를 읽고 자유롭게 토론하는 모임입니다.", categoryName: "기타", ownerName: "홍길동", participantCount: 7, isActive: true, callStartTime: "2026-07-15 21:00" }
];

const histories = [
  { id: 1, conferenceId: 1, title: "SSAFY 공통 프로젝트 회의", categoryName: "업무", callStartTime: "2026-07-14 09:00", callEndTime: "2026-07-14 10:30", participantCount: 5 },
  { id: 2, conferenceId: 2, title: "알고리즘 스터디", categoryName: "교육", callStartTime: "2026-07-14 10:00", callEndTime: "2026-07-14 12:00", participantCount: 8 },
  { id: 3, conferenceId: 1, title: "SSAFY 공통 프로젝트 회의", categoryName: "업무", callStartTime: "2026-07-13 09:00", callEndTime: "2026-07-13 09:50", participantCount: 6 },
  { id: 4, conferenceId: 7, title: "팀 데일리 스크럼", categoryName: "업무", callStartTime: "2026-07-13 09:30", callEndTime: "2026-07-13 09:45", participantCount: 7 },
  { id: 5, conferenceId: 6, title: "WebRTC 화상회의 기술 세미나", categoryName: "교육", callStartTime: "2026-07-12 14:00", callEndTime: "2026-07-12 16:00", participantCount: 11 },
  { id: 6, conferenceId: 11, title: "Spring Boot JPA 스터디", categoryName: "교육", callStartTime: "2026-07-11 17:00", callEndTime: "2026-07-11 18:30", participantCount: 6 },
  { id: 7, conferenceId: 1, title: "SSAFY 공통 프로젝트 회의", categoryName: "업무", callStartTime: "2026-07-10 09:00", callEndTime: "2026-07-10 10:00", participantCount: 4 },
  { id: 8, conferenceId: 14, title: "Git 협업 워크숍", categoryName: "교육", callStartTime: "2026-07-09 10:30", callEndTime: "2026-07-09 12:30", participantCount: 8 }
];

const getConferenceById = id => conferences.find(item => item.id === Number(id));

const getHistoriesByConferenceId = conferenceId =>
  histories.filter(item => item.conferenceId === Number(conferenceId));

export { conferences, histories, getConferenceById, getHistoriesByConferenceId };

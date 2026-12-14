// 인플루언서와 일정 데이터 — 이 파일만 고치면 지도에 반영됩니다. (현재는 가상의 샘플 데이터)
//
// 인플루언서: id(주소에 쓰이는 영문), name, color(옷·테마 색), category,
//             look(캐릭터 생김새 — chars.js 참고) 또는 photo(이미지 주소),
//             base(일정 없는 날 캐릭터가 머무는 "도시 단위" 위치 — 실제 집 주소는 넣지 마세요)
// 일정 type : popup(팝업) | fanmeet(팬미팅) | shoot(촬영) | festival(공연/행사) | travel(여행)
// country   : 'KR' 이면 카카오/네이버 길찾기, 그 외는 구글 지도 길찾기 버튼이 나옵니다.

// 카카오내비 앱을 바로 실행하려면 Kakao Developers 의 JavaScript 키를 넣으세요.
// (사이트 도메인을 카카오 앱 설정에 등록해야 동작합니다. 비워두면 카카오맵 길찾기만 표시)
window.KAKAO_JS_KEY = '';

const SEOUL = { name: '서울', lat: 37.5665, lng: 126.9780 };
const BUSAN = { name: '부산', lat: 35.1796, lng: 129.0756 };

window.INFLUENCERS = [
  {
    id: 'luna', name: '루나', look: { hair: '#6b4636', style: 'long', acc: 'bow' }, color: '#ff5c8a', category: '뷰티', base: SEOUL,
    events: [
      { date: '2026-12-05', time: '14:00 – 18:00', type: 'popup', title: '성수 팝업스토어 오픈', place: '성수동 연무장길', address: '서울 성동구 연무장길', lat: 37.5427, lng: 127.0565, country: 'KR', link: '' },
      { date: '2026-12-09', time: '10:00 – 15:00', type: 'shoot', title: '예능 프로그램 녹화', place: '상암 디지털미디어시티', address: '서울 마포구 상암동', lat: 37.5796, lng: 126.8900, country: 'KR', link: '' },
      { date: '2026-12-14', time: '19:00 – 21:00', type: 'fanmeet', title: '연말 팬미팅', place: '홍대입구역 인근 공연장', address: '서울 마포구 양화로', lat: 37.5563, lng: 126.9236, country: 'KR', link: '' },
      { date: '2026-12-19', time: '13:00 – 17:00', type: 'festival', title: '부산 크리에이터 페스티벌', place: '벡스코', address: '부산 해운대구 APEC로 55', lat: 35.1691, lng: 129.1360, country: 'KR', link: '' },
      { date: '2026-12-24', time: '12:00 – 20:00', type: 'popup', title: '도쿄 크리스마스 팝업', place: '시부야', address: 'Shibuya, Tokyo', lat: 35.6595, lng: 139.7005, country: 'JP', link: '' },
      { date: '2026-12-28', time: '09:00 – 16:00', type: 'travel', title: '제주 브이로그 촬영', place: '성산일출봉', address: '제주 서귀포시 성산읍', lat: 33.4581, lng: 126.9425, country: 'KR', link: '' },
      { date: '2027-01-03', time: '15:00 – 17:00', type: 'fanmeet', title: '새해 사인회', place: '코엑스', address: '서울 강남구 영동대로 513', lat: 37.5126, lng: 127.0590, country: 'KR', link: '' },
    ],
  },
  {
    id: 'doyun', name: '도윤', look: { hair: '#3b2f2f', style: 'short', acc: 'chef' }, color: '#ff9f1c', category: '먹방', base: SEOUL,
    events: [
      { date: '2026-12-03', time: '11:00 – 14:00', type: 'shoot', title: '광장시장 먹방 촬영', place: '광장시장', address: '서울 종로구 창경궁로 88', lat: 37.5701, lng: 126.9996, country: 'KR', link: '' },
      { date: '2026-12-11', time: '12:00 – 16:00', type: 'travel', title: '전주 맛집 투어', place: '전주 한옥마을', address: '전북 전주시 완산구', lat: 35.8150, lng: 127.1530, country: 'KR', link: '' },
      { date: '2026-12-14', time: '13:00 – 15:00', type: 'popup', title: '빵지순례 팬 모임', place: '대전 은행동', address: '대전 중구 은행동', lat: 36.3277, lng: 127.4273, country: 'KR', link: '' },
      { date: '2026-12-19', time: '13:00 – 17:00', type: 'festival', title: '부산 크리에이터 페스티벌', place: '벡스코', address: '부산 해운대구 APEC로 55', lat: 35.1700, lng: 129.1372, country: 'KR', link: '' },
      { date: '2026-12-26', time: '18:00 – 21:00', type: 'shoot', title: '방콕 야시장 먹방', place: '시암', address: 'Siam, Bangkok', lat: 13.7460, lng: 100.5340, country: 'TH', link: '' },
    ],
  },
  {
    id: 'harin', name: '하린', look: { hair: '#f0b35a', style: 'twin', acc: 'cap' }, color: '#2ec4b6', category: '여행', base: BUSAN,
    events: [
      { date: '2026-12-06', time: '07:00 – 10:00', type: 'travel', title: '해운대 일출 브이로그', place: '해운대 해수욕장', address: '부산 해운대구 우동', lat: 35.1587, lng: 129.1604, country: 'KR', link: '' },
      { date: '2026-12-14', time: '10:00 – 17:00', type: 'travel', title: '강릉 카페거리 촬영', place: '안목해변', address: '강원 강릉시 창해로', lat: 37.7720, lng: 128.9480, country: 'KR', link: '' },
      { date: '2026-12-20', time: '14:00 – 16:00', type: 'fanmeet', title: '여행 토크 콘서트', place: '대구 동성로', address: '대구 중구 동성로', lat: 35.8690, lng: 128.5940, country: 'KR', link: '' },
      { date: '2026-12-28', time: '10:00 – 15:00', type: 'travel', title: '제주 겨울 여행', place: '성산일출봉', address: '제주 서귀포시 성산읍', lat: 33.4590, lng: 126.9410, country: 'KR', link: '' },
    ],
  },
  {
    id: 'gio', name: '지오', look: { hair: '#2f3a5c', style: 'short', acc: 'headset' }, color: '#6c5ce7', category: '게임', base: SEOUL,
    events: [
      { date: '2026-12-08', time: '19:00 – 22:00', type: 'shoot', title: '합동 방송 녹화', place: '잠실 롯데월드몰', address: '서울 송파구 올림픽로 300', lat: 37.5130, lng: 127.1040, country: 'KR', link: '' },
      { date: '2026-12-14', time: '11:00 – 18:00', type: 'festival', title: '게임쇼 무대 행사', place: '킨텍스', address: '경기 고양시 일산서구 킨텍스로', lat: 37.6690, lng: 126.7460, country: 'KR', link: '' },
      { date: '2026-12-22', time: '15:00 – 18:00', type: 'fanmeet', title: '팬 사인회', place: '더현대 서울', address: '서울 영등포구 여의대로 108', lat: 37.5259, lng: 126.9284, country: 'KR', link: '' },
    ],
  },
  {
    id: 'moka', name: '모카', look: { hair: '#ff7aa8', style: 'bun', acc: 'star' }, color: '#00a8e8', category: '댄스', base: SEOUL,
    events: [
      { date: '2026-12-10', time: '16:00 – 18:00', type: 'festival', title: '버스킹 공연', place: '홍대 걷고싶은거리', address: '서울 마포구 어울마당로', lat: 37.5549, lng: 126.9220, country: 'KR', link: '' },
      { date: '2026-12-17', time: '14:00 – 17:00', type: 'shoot', title: '챌린지 영상 촬영', place: '인천 송도 센트럴파크', address: '인천 연수구 컨벤시아대로', lat: 37.3920, lng: 126.6390, country: 'KR', link: '' },
      { date: '2026-12-19', time: '18:00 – 20:00', type: 'festival', title: '부산 크리에이터 페스티벌 축하 무대', place: '벡스코', address: '부산 해운대구 APEC로 55', lat: 35.1683, lng: 129.1350, country: 'KR', link: '' },
      { date: '2026-12-31', time: '22:00 – 24:00', type: 'festival', title: '카운트다운 공연', place: '코엑스', address: '서울 강남구 영동대로 513', lat: 37.5126, lng: 127.0590, country: 'KR', link: '' },
    ],
  },
];

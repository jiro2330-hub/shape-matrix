// 게임에서 실제로 쓴 클래스만 뽑기 위해 _build/pre.html 을 읽는다
const path = require('path');
module.exports = {
  content: [path.join(__dirname, '..', '..', '_build', 'pre.html')],
  theme: { extend: { fontFamily: { sans: ['Pretendard', '-apple-system', 'Malgun Gothic', 'sans-serif'] } } },
}

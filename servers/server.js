/* eslint-disable */
const http = require('http');
const { URL } = require('url');

const PORT = process.env.PORT || 3001;

// ─────────────────────────────────────────────────────────────
// 고정 응답 데이터
// ─────────────────────────────────────────────────────────────
const FIXED_EDITED_VOD = {
  liveDisplayTitle: '[샘플] 다시보기 편집 테스트 라이브',
  originalClipLinkId: 123456789,
  originalVid: 'v1234567890abcdef',
  editedVid: null,
  editedRanges: [
    { startInMillis: 0, stopInMillis: 600000 }, // 0~10분
    { startInMillis: 900000, stopInMillis: 1800000 }, // 15~30분
  ],
  liveType: 'ORIGINAL', // 'ORIGINAL' | 'BRAND' | 'SHOPPING_LIVE_PRO' 등
  userInfo: 'test_user@kakao.com',
};

// ?scenario=xxx 쿼리로 시나리오 전환 가능
const SCENARIOS = {
  default: () => ({ status: 200, body: FIXED_EDITED_VOD }),

  // 이미 편집되어 editedVid 가 있는 상태
  edited: () => ({
    status: 200,
    body: {
      ...FIXED_EDITED_VOD,
      editedVid: 'v_edited_abcdef123456',
    },
  }),

  // 브랜드 라이브 (cutting 미지원)
  brand: () => ({
    status: 200,
    body: { ...FIXED_EDITED_VOD, liveType: 'BRAND' },
  }),

  // 영상 편집 중 에러
  editing: () => ({
    status: 400,
    body: { errorCode: 'ON_VIDEO_EDITING', errorMessage: '현재 영상 편집이 진행 중입니다.' },
  }),

  // 권한 없는 라이브
  unauthorized: () => ({
    status: 403,
    body: {
      errorCode: 'UNAUTHORIZED_LIVE_ID_ERROR',
      errorMessage: '접근 권한이 없는 라이브입니다.',
    },
  }),
};

// ─────────────────────────────────────────────────────────────
// 유틸
// ─────────────────────────────────────────────────────────────
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Expose-Headers': '*',
};

const sendJson = (res, status, body) => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...CORS_HEADERS,
  });
  res.end(JSON.stringify(body));
};

const readBody = (req) =>
  new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => (data += chunk));
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        resolve({});
      }
    });
  });

// ─────────────────────────────────────────────────────────────
// 라우팅
// ─────────────────────────────────────────────────────────────
const handlers = [
  // GET /v1/vods/edited?liveContentId=...&scenario=default|edited|brand|editing|unauthorized
  {
    method: 'GET',
    path: '/v1/vods/edited',
    handle: (req, res, url) => {
      const liveContentId = url.searchParams.get('liveContentId');
      const scenarioKey = url.searchParams.get('scenario') || 'default';
      const scenario = SCENARIOS[scenarioKey] || SCENARIOS.default;
      const { status, body } = scenario();

      if (status >= 400) return sendJson(res, status, body);

      sendJson(res, 200, {
        ...body,
        liveDisplayTitle: `${body.liveDisplayTitle} (id: ${liveContentId})`,
      });
    },
  },

  // POST /v1/vods/edit
  {
    method: 'POST',
    path: '/v1/vods/edit',
    handle: async (req, res) => {
      const body = await readBody(req);
      console.log('  request body:', JSON.stringify(body));

      sendJson(res, 200, {
        liveContentId: body.liveContentId ?? 0,
        originalVid: body.originalVid ?? '',
        editedRanges: body.editedRanges ?? [],
      });
    },
  },
];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    return res.end();
  }

  const matched = handlers.find((h) => h.method === req.method && h.path === url.pathname);
  if (matched) return matched.handle(req, res, url);

  sendJson(res, 404, {
    errorCode: 'NOT_FOUND',
    errorMessage: `No mock for ${req.method} ${url.pathname}`,
  });
});

server.listen(PORT, () => {
  console.log(`Mock server listening on http://localhost:${PORT}`);
  console.log('');
  console.log('Routes:');
  console.log(
    '  GET  /v1/vods/edited?liveContentId=123&scenario=default|edited|brand|editing|unauthorized'
  );
  console.log('  POST /v1/vods/edit');
});

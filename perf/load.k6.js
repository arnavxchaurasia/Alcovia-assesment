import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '10s', target: 10 },
    { duration: '15s', target: 50 },
    { duration: '5s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<50'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:3000';
const JSON_HEADERS = { 'Content-Type': 'application/json' };

export default function () {
  const toolsRes = http.get(`${BASE_URL}/tools`);
  check(toolsRes, { 'GET /tools 200': (r) => r.status === 200 });

  const sessRes = http.post(
    `${BASE_URL}/tools/list_sessions`,
    JSON.stringify({
      caller_id: 'ST001',
      role: 'teen',
      args: { student_id: 'ST001', status: 'upcoming' },
    }),
    { headers: JSON_HEADERS },
  );
  check(sessRes, {
    'list_sessions ok:true': (r) => r.status === 200 && r.json('ok') === true,
  });

  const faqRes = http.post(
    `${BASE_URL}/tools/search_faqs`,
    JSON.stringify({
      caller_id: 'ST004',
      role: 'teen',
      args: { query: 'how long is a mentor session' },
    }),
    { headers: JSON_HEADERS },
  );
  check(faqRes, {
    'search_faqs ok:true': (r) => r.status === 200 && r.json('ok') === true,
  });

  sleep(0.1);
}

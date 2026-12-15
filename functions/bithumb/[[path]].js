// Cloudflare Pages 함수: 폰 브라우저가 빗썸을 직접 못 부를 때 쓰는 중계 (같은 주소라 CORS 문제 없음)
// 설정의 '빗썸 중계 주소'에 /bithumb 를 넣으면 이 함수를 거칩니다. 키는 저장하지 않고 그대로 전달만 합니다.
export async function onRequest({ request, params }) {
  if (!['GET', 'POST', 'DELETE'].includes(request.method)) return new Response('method not allowed', { status: 405 });
  const path = [].concat(params.path || []).join('/');
  if (!/^v1\/[a-z0-9_/\-]+$/i.test(path)) return new Response('bad path', { status: 400 });
  const src = new URL(request.url);
  const url = `https://api.bithumb.com/${path}${src.search}`;
  const headers = new Headers({ accept: 'application/json' });
  for (const h of ['authorization', 'content-type']) if (request.headers.get(h)) headers.set(h, request.headers.get(h));
  const res = await fetch(url, { method: request.method, headers, body: request.method === 'POST' ? await request.text() : undefined });
  return new Response(res.body, { status: res.status, headers: { 'content-type': res.headers.get('content-type') || 'application/json', 'cache-control': 'no-store' } });
}

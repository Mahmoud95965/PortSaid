import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * توجيه الدومين الفرعي partners.* لبوابة التجار.
 * أي طلب جاي على partners.port-said-hub.site (أو partners.localhost
 * للتطوير) بيتعاد توجيهه داخلياً لصفحات /partners — من غير ما يغيّر
 * الـ URL اللي شايفه التاجر. باقي النطاقات (www والرئيسي) بتعدي
 * من غير أي تغيير، ومسارات /api و /_next و /partners نفسها بتعدي.
 */
export function middleware(req: NextRequest) {
  const host = (req.headers.get('host') || '').split(':')[0].toLowerCase();
  if (!host.startsWith('partners.')) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (
    pathname.startsWith('/api') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/partners')
  ) {
    return NextResponse.next();
  }

  const url = req.nextUrl.clone();
  url.pathname = pathname === '/' ? '/partners' : `/partners${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

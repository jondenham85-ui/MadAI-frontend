import { NextResponse, type NextRequest } from 'next/server';
import { hasSessionCookie } from '@/lib/supabase-proxy.mjs';

const SHOPIFY_FRAME_ANCESTORS =
  "frame-ancestors https://uunwqe-eu.myshopify.com https://admin.shopify.com;";

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isShopifyEmbeddedPage =
    pathname === '/business' ||
    pathname.startsWith('/business/') ||
    pathname === '/login';

  // Shopify requires an explicit frame-ancestors policy on HTML pages that
  // render inside Admin. This MADSI deployment currently serves MAD Warehouse.
  // Keep this allow-list pinned to that store and Shopify Admin; do not derive
  // an ancestor origin from an untrusted query parameter.
  if (isShopifyEmbeddedPage) {
    const response = NextResponse.next();
    response.headers.set('Content-Security-Policy', SHOPIFY_FRAME_ANCESTORS);
    return response;
  }

  // Cookie presence gates page navigation only. Every API verifies the
  // Supabase access token and permissions independently.
  if (!hasSessionCookie(request.headers.get('Cookie'))) {
    const login = new URL('/login', request.url);
    login.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/business/:path*',
    '/login',
    '/admin/:path*',
    '/developers/review/:path*',
    '/analytics/:path*',
    '/revenue/:path*',
    '/system/:path*',
    '/operations/:path*',
    '/memory/:path*',
    '/shopmad/:path*',
    '/synth/:path*',
    '/agents/:path*',
  ],
};

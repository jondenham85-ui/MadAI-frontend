import { createElement } from 'react';
import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const contentType = 'image/png';
export const size = { width: 180, height: 180 };

export async function GET() {
  const artwork = createElement(
    'div',
    {
      style: {
        width: '180px',
        height: '180px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '38px',
        background: '#031b1e',
        border: '2px solid #19e6d0',
        color: '#c8fff8',
        fontSize: 112,
        fontWeight: 800,
        fontFamily: 'Arial',
        letterSpacing: '-10px',
      },
    },
    'M',
  );
  return new ImageResponse(artwork, { width: 180, height: 180 });
}

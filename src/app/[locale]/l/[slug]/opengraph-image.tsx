import { ImageResponse } from 'next/og';

export const alt = 'Atelier — You have a letter';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'radial-gradient(circle at 50% 42%, #efe0be 0%, #dfc79a 62%, #b99460 100%)',
          color: '#2C1B10',
          fontFamily: 'Georgia, serif',
          position: 'relative',
          padding: 48,
        }}
      >
        {/* Outer parchment border */}
        <div
          style={{
            position: 'absolute',
            inset: 28,
            border: '2px solid rgba(44, 27, 16, 0.32)',
            display: 'flex',
          }}
        />

        {/* Tied Parchment Envelope */}
        <div
          style={{
            width: 440,
            height: 256,
            background: '#e5cfa3',
            border: '3px solid #3c2415',
            borderRadius: 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            boxShadow: '0 18px 36px rgba(44, 27, 16, 0.28)',
          }}
        >
          {/* Hemp twine vertical & horizontal */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 217,
              width: 6,
              background: '#6e4e2e',
              display: 'flex',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 125,
              height: 6,
              background: '#6e4e2e',
              display: 'flex',
            }}
          />
          {/* Deep wine wax seal */}
          <div
            style={{
              width: 82,
              height: 82,
              borderRadius: 999,
              background: '#6A1628',
              border: '3px solid #3b0914',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#f4e5ca',
              fontSize: 38,
              fontStyle: 'italic',
              boxShadow: '0 6px 14px rgba(38, 10, 16, 0.45)',
            }}
          >
            A
          </div>
        </div>

        {/* Site name & Headline */}
        <div
          style={{
            marginTop: 34,
            fontSize: 22,
            letterSpacing: '0.32em',
            textTransform: 'uppercase',
            color: '#4F3320',
            display: 'flex',
          }}
        >
          ATELIER
        </div>
        <div
          style={{
            marginTop: 10,
            fontSize: 54,
            fontStyle: 'italic',
            color: '#2C1B10',
            display: 'flex',
          }}
        >
          You have a letter
        </div>
      </div>
    ),
    { ...size },
  );
}

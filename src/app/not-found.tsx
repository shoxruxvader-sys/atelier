import React from 'react';
import Link from 'next/link';

export default function RootNotFoundPage() {
  return (
    <html lang="uz">
      <head>
        <title>404 — Letters Atelier</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px 16px',
          background:
            'radial-gradient(circle at 50% 30%, #f4e7ce 0%, #ead9b8 58%, #d7be90 100%)',
          color: '#2c1b10',
          fontFamily: '"EB Garamond", Georgia, "Times New Roman", serif',
          WebkitFontSmoothing: 'antialiased',
        }}
      >
        <main
          data-testid="root-not-found"
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: 560,
            backgroundColor: '#f4e7ce',
            border: '1px solid rgba(74, 42, 18, 0.28)',
            borderRadius: 12,
            padding: '48px 32px',
            textAlign: 'center',
            boxShadow: '0 20px 44px rgba(44, 27, 16, 0.19)',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 12,
              borderRadius: 8,
              border: '1px solid rgba(169, 137, 79, 0.45)',
              pointerEvents: 'none',
            }}
          />

          <div
            style={{
              margin: '0 auto 24px',
              width: 80,
              height: 80,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg
              viewBox="0 0 96 96"
              width={80}
              height={80}
              style={{ filter: 'drop-shadow(0 6px 14px rgba(38, 10, 16, 0.38))' }}
              aria-hidden="true"
            >
              <path
                d="M48 4 C54 4 58 8 64 9 C70 10 76 11 80 16 C85 21 85 27 87 33 C89 39 92 43 92 49 C92 55 88 60 86 66 C84 72 83 78 78 82 C73 86 67 86 61 88 C55 90 52 93 46 92 C40 92 36 88 30 87 C24 86 18 85 14 80 C9 75 10 69 8 63 C6 57 3 52 4 46 C5 40 9 35 10 29 C11 23 13 17 18 13 C23 9 29 10 35 8 C41 6 43 4 48 4 Z"
                fill="#6A1628"
                stroke="#420A16"
                strokeWidth="2.5"
              />
              <circle
                cx="48"
                cy="48"
                r="30"
                fill="none"
                stroke="rgba(245, 230, 204, 0.38)"
                strokeWidth="1.5"
              />
              <text
                x="48"
                y="55"
                textAnchor="middle"
                fill="#F5E6CC"
                fontFamily="Georgia, serif"
                fontStyle="italic"
                fontSize="24"
                letterSpacing="1"
              >
                404
              </text>
            </svg>
          </div>

          <p
            style={{
              margin: 0,
              fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
              fontSize: 11,
              letterSpacing: '0.26em',
              textTransform: 'uppercase',
              color: '#7a5c2c',
            }}
          >
            Letters Atelier · 404
          </p>

          <h1
            style={{
              margin: '12px 0 0',
              fontSize: 32,
              fontWeight: 600,
              lineHeight: 1.2,
              color: '#2c1b10',
            }}
          >
            This page could not be found
          </h1>

          <div
            aria-hidden="true"
            style={{
              margin: '20px auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
              color: '#7a5c2c',
            }}
          >
            <span style={{ display: 'inline-block', width: 48, height: 1, backgroundColor: 'rgba(169,137,79,0.55)' }} />
            <span style={{ fontSize: 12 }}>✦</span>
            <span style={{ display: 'inline-block', width: 48, height: 1, backgroundColor: 'rgba(169,137,79,0.55)' }} />
          </div>

          <p
            style={{
              margin: '0 auto',
              maxWidth: 420,
              fontSize: 16,
              lineHeight: 1.6,
              color: '#523522',
            }}
          >
            Like a letter tucked away in an old desk drawer, the page you are looking for may have
            moved or never been penned.
          </p>

          <div
            style={{
              position: 'relative',
              zIndex: 1,
              marginTop: 30,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
            }}
          >
            <Link
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: 44,
                padding: '10px 24px',
                borderRadius: 999,
                backgroundColor: '#6a1628',
                color: '#f5e6cc',
                textDecoration: 'none',
                fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
                fontSize: 12,
                fontWeight: 500,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
              }}
            >
              Return home
            </Link>
            <Link
              href="/create"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: 44,
                padding: '10px 24px',
                borderRadius: 999,
                border: '1px solid #a9894f',
                backgroundColor: 'transparent',
                color: '#2c1b10',
                textDecoration: 'none',
                fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
                fontSize: 12,
                fontWeight: 500,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
              }}
            >
              Create a letter
            </Link>
          </div>

          <nav
            aria-label="Languages"
            style={{
              position: 'relative',
              zIndex: 1,
              marginTop: 28,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 14,
              fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
              fontSize: 12,
              color: '#523522',
            }}
          >
            <Link href="/uz" style={{ color: '#523522', textDecoration: 'underline' }}>
              O‘zbekcha
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/en" style={{ color: '#523522', textDecoration: 'underline' }}>
              English
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/ru" style={{ color: '#523522', textDecoration: 'underline' }}>
              Русский
            </Link>
          </nav>
        </main>
      </body>
    </html>
  );
}

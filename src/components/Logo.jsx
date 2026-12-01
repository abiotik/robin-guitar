import React from 'react';
export default function Logo({ size = 26 }) {
  return <svg className="logo" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
    <path d="M50 94C40 94 12 58 12 35 12 16 29 7 50 7s38 9 38 28C88 58 60 94 50 94Z" fill="#27614d" />
    <path d="M23 44c5-18 20-25 33-20 9 3 14 10 15 19l10 4-10 4c-3 16-15 25-29 24-12-1-20-11-19-31Z" fill="#f8f1df" />
    <path d="M27 53c4 14 15 21 25 20 9-1 15-7 18-15-12 3-25-2-32-13-3 4-7 7-11 8Z" fill="#d75a43" />
    <circle cx="59" cy="36" r="2.8" fill="#173d32" />
    <path d="M39 21v51M47 18v56M55 19v54" stroke="#173d32" strokeOpacity=".24" strokeWidth="1.4" strokeLinecap="round" />
  </svg>;
}

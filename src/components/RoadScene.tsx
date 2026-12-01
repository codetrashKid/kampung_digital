/**
 * Hiasan jalan di bagian bawah halaman publik: mobil dan sepeda berjalan melintas (animasi CSS murni).
 * Hanya dekorasi: disembunyikan dari pembaca layar, tidak bisa diklik, dan berhenti bila pengguna
 * memilih "kurangi gerakan" (lihat `.road-*` di globals.css).
 */
function Car() {
  return (
    <svg viewBox="0 0 120 52" width="96" height="42" focusable="false">
      <path d="M8 36 L8 28 Q8 24 13 23 L30 20 L42 8 Q44 6 48 6 L78 6 Q82 6 85 9 L96 21 L108 24 Q114 26 114 31 L114 36 Z" fill="#0f6b4a" />
      <path d="M45 10 L40 20 L62 20 L62 10 Z" fill="#cfe9f7" />
      <path d="M67 10 L67 20 L90 20 L81 10 Z" fill="#cfe9f7" />
      <rect x="106" y="27" width="8" height="5" rx="2" fill="#f2a93b" />
      <rect x="8" y="28" width="5" height="5" rx="2" fill="#e04b3a" />
      <g className="road-wheel" style={{ transformOrigin: "30px 38px" }}>
        <circle cx="30" cy="38" r="9" fill="#14231b" />
        <circle cx="30" cy="38" r="4" fill="#cfd9d1" />
        <rect x="29" y="30" width="2" height="16" fill="#5a6b61" />
      </g>
      <g className="road-wheel" style={{ transformOrigin: "92px 38px" }}>
        <circle cx="92" cy="38" r="9" fill="#14231b" />
        <circle cx="92" cy="38" r="4" fill="#cfd9d1" />
        <rect x="91" y="30" width="2" height="16" fill="#5a6b61" />
      </g>
    </svg>
  );
}

function Bicycle() {
  return (
    <svg viewBox="0 0 90 56" width="72" height="45" focusable="false">
      <g className="road-wheel" style={{ transformOrigin: "16px 40px" }}>
        <circle cx="16" cy="40" r="12" fill="none" stroke="#14231b" strokeWidth="3" />
        <path d="M16 28 L16 52 M4 40 L28 40" stroke="#5a6b61" strokeWidth="1.5" />
      </g>
      <g className="road-wheel" style={{ transformOrigin: "72px 40px" }}>
        <circle cx="72" cy="40" r="12" fill="none" stroke="#14231b" strokeWidth="3" />
        <path d="M72 28 L72 52 M60 40 L84 40" stroke="#5a6b61" strokeWidth="1.5" />
      </g>
      {/* rangka */}
      <path d="M16 40 L34 40 L46 22 L68 22 L72 40 M34 40 L28 22 M46 22 L34 40" fill="none" stroke="#f2a93b" strokeWidth="3" strokeLinejoin="round" />
      <path d="M24 22 L34 22 M64 18 L70 18" stroke="#14231b" strokeWidth="3" strokeLinecap="round" />
      {/* pengendara */}
      <circle cx="40" cy="6" r="5" fill="#0b2a4a" />
      <path d="M40 12 L38 24 L46 36 M38 24 L30 40 M40 14 L58 20" fill="none" stroke="#0b2a4a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function RoadScene() {
  return (
    <div className="road-scene" aria-hidden="true">
      <div className="road-vehicle road-car"><Car /></div>
      <div className="road-vehicle road-bike"><div className="road-bob"><Bicycle /></div></div>
      <div className="road-vehicle road-car road-car-back"><Car /></div>
      <div className="road-line" />
    </div>
  );
}

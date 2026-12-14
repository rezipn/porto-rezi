import { useEffect, useRef } from 'react';

/* Ilustrasi vektor isometrik orisinal per kartu Capabilities.
   Animasi CSS murni, loop mandiri, fase tidak sinkron, jeda di luar layar. */
export default function CapabilityArt({ index }: { index: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => el.classList.toggle('is-live', e.isIntersecting),
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={`cap-art cap-art--${index + 1}`} aria-hidden="true">
      <svg viewBox="0 0 200 130" fill="none" strokeWidth="1.4">
        {/* pelat dasar isometrik bersama */}
        <polygon className="cap-art__slab" points="100,102 168,122 100,142 32,122" transform="translate(0,-18)" />
        <polyline className="cap-art__slab-edge" points="32,104 100,124 168,104" />
        {index === 0 && (
          <g>
            {/* jendela browser + blok UI tersusun */}
            <rect className="cap-art__line" x="58" y="26" width="84" height="62" rx="5" />
            <line className="cap-art__line" x1="58" y1="40" x2="142" y2="40" />
            <circle className="cap-art__dot" cx="66" cy="33" r="2.2" />
            <circle className="cap-art__dot" cx="74" cy="33" r="2.2" />
            <circle className="cap-art__accent" cx="82" cy="33" r="2.2" />
            <rect className="cap-art__block cap-art__block--a" x="66" y="48" width="30" height="14" rx="3" />
            <rect className="cap-art__block cap-art__block--b" x="102" y="48" width="32" height="14" rx="3" />
            <rect className="cap-art__block cap-art__block--c" x="66" y="68" width="68" height="12" rx="3" />
            <g className="cap-art__cursor">
              <polygon points="118,72 118,88 123,83 126,90 129,88 126,82 132,82" />
            </g>
          </g>
        )}
        {index === 1 && (
          <g>
            {/* konveyor + kotak melewati gerbang */}
            <polygon className="cap-art__line" points="40,86 160,86 148,98 52,98" />
            <circle className="cap-art__roller" cx="62" cy="92" r="3" />
            <circle className="cap-art__roller" cx="84" cy="92" r="3" />
            <circle className="cap-art__roller" cx="106" cy="92" r="3" />
            <circle className="cap-art__roller" cx="128" cy="92" r="3" />
            <path className="cap-art__line" d="M96 86 V40 M124 86 V40 M96 40 H124" />
            <rect className="cap-art__gate" x="102" y="46" width="16" height="10" rx="2" />
            <g className="cap-art__box">
              <polygon points="0,0 16,-6 32,0 16,6" />
              <polygon points="0,0 16,6 16,20 0,14" />
              <polygon points="32,0 16,6 16,20 32,14" />
            </g>
            <g className="cap-art__box cap-art__box--2">
              <polygon points="0,0 13,-5 26,0 13,5" />
              <polygon points="0,0 13,5 13,16 0,11" />
              <polygon points="26,0 13,5 13,16 26,11" />
            </g>
          </g>
        )}
        {index === 2 && (
          <g>
            {/* grafik batang + garis gelombang */}
            <line className="cap-art__line" x1="46" y1="92" x2="158" y2="92" />
            <rect className="cap-art__bar cap-art__bar--1" x="58" y="62" width="14" height="30" rx="2" />
            <rect className="cap-art__bar cap-art__bar--2" x="82" y="48" width="14" height="44" rx="2" />
            <rect className="cap-art__bar cap-art__bar--3" x="106" y="56" width="14" height="36" rx="2" />
            <rect className="cap-art__bar cap-art__bar--4" x="130" y="36" width="14" height="56" rx="2" />
            <path
              className="cap-art__wave"
              d="M50 66 C70 40 86 78 104 52 C120 30 136 58 154 34"
            />
            <circle className="cap-art__accent cap-art__pulse" cx="154" cy="34" r="3.4" />
          </g>
        )}
        {index === 3 && (
          <g>
            {/* simpul terhubung + aliran data */}
            <path className="cap-art__link" d="M62 78 L100 44 L140 74 M100 44 L102 92 M62 78 L102 92 L140 74" />
            <path className="cap-art__flow" d="M62 78 L100 44 L140 74" />
            <path className="cap-art__flow cap-art__flow--2" d="M62 78 L102 92 L140 74" />
            <circle className="cap-art__node" cx="62" cy="78" r="9" />
            <circle className="cap-art__node cap-art__node--hub" cx="100" cy="44" r="12" />
            <circle className="cap-art__node" cx="140" cy="74" r="9" />
            <circle className="cap-art__node" cx="102" cy="92" r="7" />
            <circle className="cap-art__accent" cx="100" cy="44" r="3" />
            <circle className="cap-art__dot" cx="62" cy="78" r="2.4" />
            <circle className="cap-art__dot" cx="140" cy="74" r="2.4" />
          </g>
        )}
      </svg>
    </div>
  );
}

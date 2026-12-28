import { memo } from "react";
function trees(
  start: number,
  end: number,
  y: number,
  slope: number,
  scale: number,
  color: string,
) {
  return (
    <g fill={color}>
      {Array.from({ length: Math.floor((end - start) / 3) }, (_, i) => {
        const x = start + i * 3,
          h =
            (14 + 11 * Math.sin(i * 17) + 8 * Math.cos(i * 13.8) + (i % 7)) *
            scale;
        return (
          <use
            key={i}
            href="#pine"
            transform={
              "translate(" +
              x +
              " " +
              (y + slope * (x - start) + Math.sin(i / 5) * 3) +
              ") scale(" +
              h / 40 +
              ")"
            }
          />
        );
      })}
    </g>
  );
}
export const Scene = memo(function Scene() {
  return (
    <svg
      className="scene"
      viewBox="0 0 510 280"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#92c4ff" />
          <stop offset=".58" stopColor="#e4f2ff" />
          <stop offset="1" stopColor="#88c6ff" />
        </linearGradient>
        <linearGradient id="fade">
          <stop stopColor="#e1eeff" />
          <stop offset=".23" stopColor="#e1eeff" stopOpacity=".93" />
          <stop offset=".58" stopColor="#e1eeff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="rock" x2=".28" y2="1">
          <stop stopColor="#467be0" />
          <stop offset="1" stopColor="#aacfff" />
        </linearGradient>
        <linearGradient id="water" x2="0" y2="1">
          <stop stopColor="#c9f3ff" />
          <stop offset="1" stopColor="#5299ee" />
        </linearGradient>
        <path
          id="pine"
          d="M0-40 -5-25 -3-26 -8-15 -4-16 -10-5 -6-7 -12 0H12L6-7 10-5 4-16 8-15 3-26 5-25Z"
        />
        <g id="car">
          <path d="M0 0h44v14H0z" fill="#fff" />
          <path d="M0 3h44v5H0z" fill="#23467c" />
          <path d="M0 10h44v2H0z" fill="#3070ed" />
          {[5, 13, 21, 29, 37].map((x) => (
            <path key={x} d={"M" + x + " 3v5"} stroke="#eef6ff" />
          ))}
        </g>
      </defs>
      <path fill="url(#sky)" d="M0 0H510V280H0z" />
      <circle cx="337" cy="68" r="34" fill="#fff9df" />
      <g fill="white" opacity=".8">
        <path d="M354 46h96q-8-7-21-6-13-25-38-4-10-4-19 6Z" />
        <path d="M124 80h166l-36-5q-5-8-20-6-25-41-55-3-18-6-28 9Z" />
        <path d="M279 87h103l-58-5Z" />
      </g>
      <path
        d="m75 157 151-68 44 26 26-15 43 23 43-34 124 30 25 89H75Z"
        fill="#a2c9f9"
      />
      <path d="m128 185 116-74 13 3 26-27 44 38 62 47v35H128Z" fill="#78a8ec" />
      <path d="m214 143 69-56 44 38-25-11-8 1-13-13-8 15-7-1Z" fill="#f3faff" />
      <path
        d="m247 184 75-62 17-3 38-38 12 4 41-47 34 32 8 1 43 34v98Z"
        fill="url(#rock)"
      />
      <path
        d="m316 131 61-50 12 4 41-47-10 45-12 5-16 28-14 3-44 42 13-27Z"
        fill="#d9edff"
      />
      <path
        d="m361 104 16-23 12 4 41-47 34 32 8 1 29 24-37-15-6 7-16-18 6 22-18-30-10 22-2-12-22 26-7-5-25 23 11-18Z"
        fill="white"
      />
      <path
        d="m335 177 80-63 7 3 13-25 13 14 12-10 20 24 30-7v98Z"
        fill="#4a80d7"
      />
      <path d="m510 105-54 32-37 10-30 20-84 37h205Z" fill="#306ac4" />
      <path d="m106 130 87-12 56 34 72 22 37 28H0Z" fill="#6397df" />
      <path d="M0 190H510V280H0z" fill="url(#water)" />
      <path d="m170 142 154 50-100 6-84-5Z" fill="#356ec8" />
      <g stroke="#f1ffff" opacity=".8" strokeLinecap="round">
        {Array.from({ length: 30 }, (_, i) => (
          <path
            key={i}
            d={
              "M" +
              (218 + ((i * 41) % 200)) +
              " " +
              (194 + ((i * 11) % 83)) +
              "h" +
              ((i * 7) % 38)
            }
          />
        ))}
      </g>
      {trees(404, 515, 190, -0.39, 0.8, "#2559a8")}
      <path d="m373 195 137-49v47Z" fill="#2559a8" />
      <g transform="translate(0 6) rotate(-2 400 207)">
        {Array.from({ length: 6 }, (_, i) => (
          <path
            key={i}
            transform={"translate(" + (256 + 47 * i) + " 207)"}
            d="M0 80V0H47V80H43V28a19.5 19.5 0 0 0-39 0v52Z"
            fill="#254e91"
            stroke="#254e91"
          />
        ))}
        <path d="M252 207H520" stroke="#123467" strokeWidth="5" />
        <g transform="translate(0 190)">
          <path d="M359 0h-32q-10 0-30 12l2 2h60Z" fill="white" />
          <path d="M359 3h-32l-13 5h45Z" fill="#224880" />
          <path d="M307 10h52v2h-56Z" fill="#2862df" />
          {[360, 405, 450, 495].map((x) => (
            <use key={x} href="#car" x={x} />
          ))}
        </g>
      </g>
      <path d="M0 165 205 191 328 235 383 280H0Z" fill="#2459a4" />
      {trees(165, 335, 185, 0.36, 1.3, "#2459a4")}
      <path d="m132 189 185 75 54 16H100Z" fill="#153d82" />
      {trees(177, 340, 209, 0.46, 1.6, "#153d82")}
      <path d="m510 195-119 85h119Z" fill="#10336b" />
      {trees(411, 530, 283, -0.7, 1.8, "#10336b")}
      <use
        href="#pine"
        transform="translate(493 264) scale(3.2)"
        fill="#0b295b"
      />
      <path d="M0 0H510V280H0z" fill="url(#fade)" />
      <g fill="none" stroke="#284b83" strokeWidth="1.7" strokeLinecap="round">
        <path d="M251 41q5 0 8 4 2-6 8-7M276 29q4 0 6 3 2-4 6-5M285 52q4 0 6 3 2-4 6-5" />
      </g>
    </svg>
  );
});

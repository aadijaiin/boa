/*
 * The boa office, drawn on a 320×180 pixel grid: wall, windows, door, whiteboard,
 * coffee corner and a wooden floor. Anything that changes through the day comes in
 * as props; the scene places desks and pixel employees on top using the same grid.
 */

function Cloud({ x, y, w }: { x: number; y: number; w: number }) {
  return (
    <g>
      <rect x={x + 3} y={y} width={w - 8} height={2} fill="#f4fbff" />
      <rect x={x} y={y + 2} width={w} height={3} fill="#f4fbff" />
      <rect x={x + 1} y={y + 5} width={w - 2} height={1} fill="#d9eef9" />
    </g>
  );
}

function Window({ x, sky, id }: { x: number; sky: string; id: string }) {
  return (
    <g>
      <rect x={x - 2} y={14} width={52} height={48} fill="#8b6b4a" />
      <clipPath id={id}>
        <rect x={x} y={16} width={48} height={44} />
      </clipPath>
      <rect x={x} y={16} width={48} height={44} fill={sky} style={{ transition: "fill 2s steps(6, end)" }} />
      <g clipPath={`url(#${id})`}>
        <g className="ofc-cloud-a">
          <Cloud x={x - 6} y={22} w={20} />
        </g>
        <g className="ofc-cloud-b">
          <Cloud x={x + 26} y={36} w={16} />
        </g>
        {/* Bengaluru, roughly */}
        <rect x={x} y={50} width={8} height={10} fill="#7aa9c4" opacity={0.55} />
        <rect x={x + 9} y={45} width={6} height={15} fill="#7aa9c4" opacity={0.55} />
        <rect x={x + 18} y={52} width={10} height={8} fill="#7aa9c4" opacity={0.55} />
        <rect x={x + 31} y={47} width={7} height={13} fill="#7aa9c4" opacity={0.55} />
        <rect x={x + 40} y={53} width={8} height={7} fill="#7aa9c4" opacity={0.55} />
      </g>
      <rect x={x + 23} y={16} width={2} height={44} fill="#8b6b4a" />
      <rect x={x} y={37} width={48} height={2} fill="#8b6b4a" />
      <rect x={x - 4} y={60} width={56} height={3} fill="#a7825a" />
    </g>
  );
}

function Lamp({ x, on }: { x: number; on: boolean }) {
  return (
    <g>
      <rect x={x} y={0} width={1} height={10} fill="#3d4250" />
      <rect x={x - 5} y={10} width={11} height={4} fill="#0f8b8d" />
      <rect x={x - 1} y={14} width={3} height={1} fill={on ? "#fff1a6" : "#c9ccd2"} />
      <g style={{ opacity: on ? 1 : 0, transition: "opacity 1.2s steps(4, end)" }}>
        <rect x={x - 6} y={15} width={13} height={8} fill="#fff1a6" opacity={0.22} />
        <rect x={x - 10} y={23} width={21} height={10} fill="#fff1a6" opacity={0.16} />
        <rect x={x - 14} y={33} width={29} height={12} fill="#fff1a6" opacity={0.1} />
      </g>
    </g>
  );
}

/** boa's mark (a saffron centre ringed by six ink dots), as a framed poster. */
function Poster() {
  const dots = [0, 60, 120, 180, 240, 300].map((a) => [
    Math.round(267 + 5 * Math.cos((a * Math.PI) / 180)),
    Math.round(30 + 5 * Math.sin((a * Math.PI) / 180)),
  ]);
  return (
    <g>
      <rect x={258} y={18} width={20} height={28} fill="#8b6b4a" />
      <rect x={260} y={20} width={16} height={24} fill="#ffffff" />
      <rect x={266} y={29} width={2} height={2} fill="#e8771b" />
      {dots.map(([x, y], i) => (
        <rect key={i} x={x} y={y} width={2} height={2} fill="#1b1a17" />
      ))}
      <rect x={263} y={39} width={10} height={2} fill="#1b1a17" />
    </g>
  );
}

export function Room({
  sky,
  lampsOn,
  doorOpen,
  minutes,
  printing,
  brewing,
}: {
  sky: string;
  lampsOn: boolean;
  doorOpen: boolean;
  minutes: number;
  printing: number;
  brewing: boolean;
}) {
  const minuteDeg = (minutes % 60) * 6;
  const hourDeg = ((minutes / 60) % 12) * 30;

  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="none" shapeRendering="crispEdges" className="absolute inset-0 size-full" aria-hidden>
      {/* Wall */}
      <rect width={320} height={100} fill="#f3ead7" />
      <rect y={84} width={320} height={14} fill="#e9dcc0" />
      <rect y={84} width={320} height={1} fill="#d8c7a3" />
      <rect y={97} width={320} height={3} fill="#b89c74" />

      {/* Floor planks */}
      <rect y={100} width={320} height={80} fill="#d9b98c" />
      {Array.from({ length: 8 }, (_, r) => (
        <g key={r}>
          <rect y={100 + r * 10} width={320} height={1} fill="#caa677" />
          {Array.from({ length: 9 }, (_, k) => (
            <rect key={k} x={(r % 2 ? 20 : 0) + k * 40} y={101 + r * 10} width={1} height={9} fill="#caa677" />
          ))}
        </g>
      ))}

      {/* Rug */}
      <rect x={96} y={163} width={180} height={15} fill="#e9c9a3" />
      <rect x={98} y={165} width={176} height={11} fill="#f3dcbf" />
      {Array.from({ length: 22 }, (_, i) => (
        <rect key={i} x={102 + i * 8} y={170} width={4} height={1} fill="#e8771b" opacity={0.5} />
      ))}

      {/* Door, with an exit sign */}
      <rect x={5} y={49} width={24} height={51} fill="#8b6b4a" />
      <rect x={7} y={51} width={20} height={49} fill="#3d3229" />
      <g className="ofc-door" style={{ transform: doorOpen ? "scaleX(0.2)" : "none" }}>
        <rect x={7} y={51} width={20} height={49} fill="#b7834f" />
        <rect x={9} y={54} width={16} height={18} fill="#a7764a" />
        <rect x={9} y={76} width={16} height={20} fill="#a7764a" />
        <rect x={23} y={75} width={2} height={2} fill="#f3c443" />
      </g>
      <rect x={10} y={42} width={14} height={5} fill="#1b1a17" />
      <rect x={12} y={44} width={10} height={1} fill="#2f9e5b" />

      {/* Whiteboard with a live bar chart */}
      <rect x={38} y={18} width={60} height={44} fill="#c9ccd2" />
      <rect x={40} y={20} width={56} height={40} fill="#fbfbf8" />
      <rect x={44} y={24} width={18} height={2} fill="#0f8b8d" />
      <rect x={44} y={28} width={12} height={1} fill="#1b1a17" opacity={0.4} />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x={46 + i * 7}
          y={36}
          width={4}
          height={20}
          fill={i === 3 ? "#c8372d" : "#2f9e5b"}
          className="ofc-bar"
          style={{ animationDelay: `${-i * 1.1}s` }}
        />
      ))}
      <rect x={44} y={56} width={34} height={1} fill="#1b1a17" opacity={0.5} />
      <rect x={84} y={24} width={8} height={7} fill="#fcd34d" />
      <rect x={84} y={33} width={8} height={7} fill="#f9a8c9" />
      <rect x={84} y={42} width={8} height={7} fill="#a7e3b8" />
      <rect x={38} y={62} width={60} height={2} fill="#9aa0a8" />

      {/* Filing cabinet and printer */}
      <rect x={40} y={80} width={28} height={20} fill="#c2c7cf" />
      <rect x={42} y={84} width={24} height={1} fill="#9aa0a8" />
      <rect x={42} y={91} width={24} height={1} fill="#9aa0a8" />
      <rect x={52} y={86} width={4} height={1} fill="#6b7280" />
      <rect x={52} y={93} width={4} height={1} fill="#6b7280" />
      <rect x={42} y={72} width={24} height={8} fill="#e6e8ec" />
      <rect x={44} y={75} width={20} height={1} fill="#55555e" />
      <rect x={61} y={73} width={2} height={1} fill={printing ? "#2f9e5b" : "#9aa0a8"} />
      {printing > 0 && (
        <g key={printing} className="ofc-print">
          <rect x={47} y={66} width={14} height={9} fill="#fbfbf8" />
          <rect x={49} y={68} width={9} height={1} fill="#1b1a17" opacity={0.35} />
          <rect x={49} y={70} width={7} height={1} fill="#1b1a17" opacity={0.35} />
        </g>
      )}

      {/* Windows */}
      <Window x={112} sky={sky} id="ofc-win-a" />
      <Window x={172} sky={sky} id="ofc-win-b" />

      {/* Clock that follows the in-game time */}
      <rect x={237} y={18} width={13} height={14} fill="#3d4250" />
      <rect x={236} y={19} width={15} height={12} fill="#3d4250" />
      <rect x={238} y={19} width={11} height={12} fill="#fbfbf8" />
      <rect x={237} y={20} width={13} height={10} fill="#fbfbf8" />
      <g style={{ transform: `rotate(${hourDeg}deg)`, transformOrigin: "243.5px 25.5px" }}>
        <rect x={243} y={22} width={1} height={4} fill="#1b1a17" />
      </g>
      <g style={{ transform: `rotate(${minuteDeg}deg)`, transformOrigin: "243.5px 25.5px" }}>
        <rect x={243} y={20} width={1} height={6} fill="#e8771b" />
      </g>

      <Poster />

      {/* Plant */}
      <g className="ofc-sway">
        <rect x={266} y={70} width={3} height={18} fill="#1f7a45" />
        <rect x={261} y={74} width={6} height={3} fill="#2f9e5b" />
        <rect x={269} y={72} width={6} height={3} fill="#2f9e5b" />
        <rect x={260} y={80} width={7} height={3} fill="#2f9e5b" />
        <rect x={269} y={79} width={7} height={3} fill="#1f7a45" />
        <rect x={264} y={67} width={6} height={4} fill="#4cc27a" />
      </g>
      <rect x={262} y={88} width={12} height={2} fill="#d97f4d" />
      <rect x={263} y={90} width={10} height={10} fill="#c86b3c" />

      {/* Coffee corner */}
      <rect x={284} y={78} width={34} height={2} fill="#a7825a" />
      <rect x={285} y={80} width={32} height={20} fill="#8b6b4a" />
      <rect x={288} y={84} width={12} height={12} fill="#7a5a3c" />
      <rect x={302} y={84} width={12} height={12} fill="#7a5a3c" />
      <rect x={290} y={62} width={14} height={16} fill="#3d4250" />
      <rect x={292} y={64} width={10} height={5} fill="#55555e" />
      <rect x={300} y={65} width={1} height={1} fill={brewing ? "#2f9e5b" : "#c8372d"} />
      <rect x={295} y={73} width={4} height={5} fill="#fbfbf8" />
      <rect x={299} y={74} width={1} height={2} fill="#fbfbf8" />
      <g className={brewing ? "ofc-steam is-on" : "ofc-steam"}>
        <rect x={296} y={68} width={1} height={2} fill="#ffffff" />
        <rect x={297} y={65} width={1} height={2} fill="#ffffff" />
      </g>
      <rect x={308} y={74} width={4} height={4} fill="#f9a8c9" />
      <rect x={312} y={75} width={4} height={3} fill="#0f8b8d" />

      {/* Ceiling lamps */}
      <Lamp x={74} on={lampsOn} />
      <Lamp x={166} on={lampsOn} />
      <Lamp x={300} on={lampsOn} />

      {/* Office cat, napping on a cushion */}
      <rect x={284} y={168} width={26} height={6} fill="#f9a8c9" />
      <rect x={286} y={166} width={22} height={2} fill="#fbc4da" />
      <rect x={289} y={162} width={14} height={5} fill="#f2b33d" />
      <rect x={300} y={160} width={6} height={5} fill="#f2b33d" />
      <rect x={300} y={159} width={1} height={1} fill="#f2b33d" />
      <rect x={305} y={159} width={1} height={1} fill="#f2b33d" />
      <rect x={302} y={162} width={1} height={1} fill="#2a2420" />
      <rect x={292} y={162} width={2} height={5} fill="#d99a2b" />
      <rect x={296} y={162} width={2} height={5} fill="#d99a2b" />
      <rect x={286} y={165} width={4} height={2} fill="#f2b33d" />
      <g className="ofc-zzz">
        <rect x={308} y={154} width={3} height={1} fill="#1b1a17" />
        <rect x={310} y={155} width={1} height={1} fill="#1b1a17" />
        <rect x={309} y={156} width={1} height={1} fill="#1b1a17" />
        <rect x={308} y={157} width={3} height={1} fill="#1b1a17" />
      </g>
    </svg>
  );
}

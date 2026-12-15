import { useEffect, useRef, useState } from 'react';

interface RealisticDieProps {
  value: number; // 1..6
  rollNonce?: number; // increment to trigger 3D tumble roll animation
  index?: number; // stagger offset per die
  highlight?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 36,
  md: 54,
  lg: 64,
};

// Target orientation (rotateX, rotateY) that brings each face directly to the viewer (+Z)
const FACE_ANGLES: Record<number, [number, number]> = {
  1: [0, 0],
  2: [0, -90],
  3: [-90, 0],
  4: [90, 0],
  5: [0, 90],
  6: [0, 180],
};

// 3x3 grid indices for pips on faces 1..6
const PIP_LAYOUT: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function FacePips({
  face,
  size,
  highlight,
}: {
  face: number;
  size: 'sm' | 'md' | 'lg';
  highlight?: boolean;
}) {
  const active = PIP_LAYOUT[face] || [];
  const isRed = face === 1 || face === 4;
  const pad = size === 'sm' ? 'p-1.5 gap-0.5' : size === 'lg' ? 'p-2.5 gap-1' : 'p-2 gap-1';

  const pipClass = (isCenterOne: boolean) => {
    if (isCenterOne) {
      return size === 'sm' ? 'h-3 w-3' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';
    }
    return size === 'sm' ? 'h-1.5 w-1.5' : size === 'lg' ? 'h-2.5 w-2.5' : 'h-2 w-2';
  };

  return (
    <div
      className={`dice-face grid grid-cols-3 grid-rows-3 ${pad} ${
        highlight ? 'dice-face-highlight' : ''
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => {
        const show = active.includes(idx);
        const isBigOne = face === 1 && idx === 4;
        return (
          <div key={idx} className="flex items-center justify-center">
            {show && (
              <span
                className={`dice-pip block ${pipClass(isBigOne)} ${
                  isRed
                    ? 'bg-gradient-to-br from-[#cf3f37] to-[#982520]'
                    : 'bg-gradient-to-br from-[#2d2924] to-[#0f0d0b]'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function RealisticDie({
  value,
  rollNonce = 0,
  index = 0,
  highlight = false,
  size = 'md',
}: RealisticDieProps) {
  const safeVal = Math.max(1, Math.min(6, Math.round(value) || 1));
  const px = SIZE_PX[size];
  const half = px / 2;

  const spinCyclesRef = useRef(0);
  const prevNonceRef = useRef(rollNonce);
  const [hopping, setHopping] = useState(false);

  // Add full 360deg tumble spins each time rollNonce increments so the cube visibly tumbles in 3D
  if (rollNonce !== prevNonceRef.current) {
    prevNonceRef.current = rollNonce;
    spinCyclesRef.current += 2; // 720 deg per roll
  }

  useEffect(() => {
    if (rollNonce === 0) return;
    setHopping(true);
    const t = setTimeout(() => setHopping(false), 850);
    return () => clearTimeout(t);
  }, [rollNonce]);

  const [baseX, baseY] = FACE_ANGLES[safeVal];
  const extraX = spinCyclesRef.current * 360 + (spinCyclesRef.current > 0 ? (index % 2) * 360 : 0);
  const extraY = spinCyclesRef.current * 360 + (spinCyclesRef.current > 0 ? ((index + 1) % 2) * 360 : 0);

  // Subtle resting tilt so 3D edges remain slightly perceptible like a real physical die
  const restTiltX = baseX + extraX + (size === 'sm' ? 0 : -6);
  const restTiltY = baseY + extraY + (size === 'sm' ? 0 : index % 2 === 0 ? 7 : -7);

  const faceTransforms: Array<[number, string]> = [
    [1, `rotateY(0deg) translateZ(${half}px)`],
    [6, `rotateY(180deg) translateZ(${half}px)`],
    [2, `rotateY(90deg) translateZ(${half}px)`],
    [5, `rotateY(-90deg) translateZ(${half}px)`],
    [3, `rotateX(90deg) translateZ(${half}px)`],
    [4, `rotateX(-90deg) translateZ(${half}px)`],
  ];

  return (
    <div
      className="dice-scene relative inline-flex flex-col items-center select-none"
      style={{ width: px + 6, height: px + 12 }}
    >
      {/* Table ambient contact shadow */}
      <div
        className={`pointer-events-none absolute bottom-0 rounded-full bg-black/45 blur-[4px] ${
          hopping ? 'animate-dice-shadow' : ''
        }`}
        style={{
          width: px * 0.84,
          height: Math.max(6, px * 0.18),
          animationDelay: `${index * 45}ms`,
        }}
      />

      {/* Hopping wrapper */}
      <div
        className={hopping ? 'animate-dice-hop' : ''}
        style={{
          width: px,
          height: px,
          animationDelay: `${index * 45}ms`,
        }}
      >
        {/* 3D Cube */}
        <div
          className="dice-cube"
          style={{
            width: px,
            height: px,
            transform: `rotateX(${restTiltX}deg) rotateY(${restTiltY}deg)`,
            transitionDelay: `${index * 40}ms`,
          }}
        >
          {faceTransforms.map(([faceNum, tf]) => (
            <div
              key={faceNum}
              className="absolute inset-0"
              style={{ transform: tf, backfaceVisibility: 'hidden' }}
            >
              <FacePips face={faceNum} size={size} highlight={highlight && faceNum === safeVal} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

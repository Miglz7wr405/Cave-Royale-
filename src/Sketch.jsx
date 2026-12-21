const S = ({ children, vb, cls }) => <svg className={`sketch ${cls}`} viewBox={vb} fill="none" stroke="#d5d5d5" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
const grapes = [[0, 0], [17, -2], [34, 0], [8, 15], [25, 15], [42, 14], [16, 30], [33, 30], [24, 45]]
export const SketchGlass = () => (
  <S vb="0 0 220 260" cls="l">
    <path d="M40 34c14-14 30-18 46-14M62 24c0-9 4-16 12-20M84 22c12-10 28-10 38 0-10 9-26 10-38 0zM86 22l34 0M96 18l5 4-5 5" />
    {grapes.map(([x, y], i) => <g key={i}><circle cx={38 + x} cy={50 + y} r="9.5" /><path d={`M${32 + x} ${47 + y}c1-3 3-4 5-4`} /></g>)}
    <path d="M112 92c-8 40-4 72 28 76 32-4 36-36 28-76zM112 92c8 5 48 5 56 0M112 92c8-5 48-5 56 0M109 122c10 6 52 6 62 0M109 124c10 5 52 5 62 0M140 168v62M137 168v60M116 236c0-6 10-8 24-8s24 2 24 8-10 7-24 7-24-1-24-7z" />
    <path d="M118 130c0 14 4 24 12 30M122 128c0 12 3 20 9 26M160 102c2 10 2 18 0 26M155 135l-9 20M160 136l-10 20" />
  </S>
)
export const SketchBottle = () => (
  <S vb="0 0 240 280" cls="r">
    <path d="M62 8h32v16H62zM64 24v44c0 16-34 20-34 54v138c0 6 4 10 10 10h76c6 0 10-4 10-10V122c0-34-34-38-34-54V24M62 14h32M64 34h28M64 38h28" />
    <path d="M36 138h84v84H36zM42 144h72v72H42zM60 150c10-8 26-8 36 0M52 172h52M58 204h40" />
    <text x="78" y="192" textAnchor="middle" fontSize="15" fontFamily="Sora Variable" fill="#d5d5d5" stroke="none" letterSpacing="2">ROYAL</text>
    <path d="M36 118c2-14 10-20 18-28M42 122c2-12 8-18 16-26M118 112l-14-18M122 124l-16-20M36 232v26M42 232v26M114 232l-6 24M106 232l-6 24" />
    <path d="M152 164c-6 30-2 52 24 55 26-3 30-25 24-55zM152 164c8 4 40 4 48 0M152 164c8-4 40-4 48 0M150 188c10 5 42 5 52 0M176 219v42M173 219v40M156 266c0-5 9-7 20-7s20 2 20 7-9 6-20 6-20-1-20-6zM158 194c1 9 4 14 9 18" />
  </S>
)

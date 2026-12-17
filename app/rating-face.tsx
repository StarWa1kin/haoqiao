export function RatingFace({ hype }: { hype: boolean }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      {hype ? (
        <>
          <path fill="#ff5726" stroke="#fff4dc" strokeWidth="2.5" strokeLinejoin="round"
            d="M22 2C34 7 37 17 36 21L41 15Q52 43 24 45Q-2 44 6 18L12 23C11 14 23 12 22 2Z" />
          <path fill="#ffce42" d="M14 26Q23 22 25 13Q29 18 29 25L35 23C44 48 5 49 11 25Z" />
          <path fill="#55201a" d="M15 26L22 29Q15 34 15 26M34 26L27 29Q34 34 34 26M18 33Q24 35 31 32Q26 44 18 33" />
          <path fill="#ffac23" d="M9 3L11 8L16 10L11 12L9 17L7 12L2 10L7 8Z" />
        </>
      ) : (
        <>
          <path fill="#9185fa" stroke="#f4f1ff" strokeWidth="2.5"
            d="M6 28C6 4 38 4 39 28Q39 34 45 36Q49 42 35 41Q29 46 21 42Q0 45 3 38Z" />
          <path fill="#c8c2ff" d="M10 28C10 13 34 13 35 29Q41 40 23 38Q5 40 10 28" />
          <path fill="none" stroke="#34275d" strokeWidth="2.6" strokeLinecap="round"
            d="M13 25L18 29M18 25L13 29M26 25L31 29M31 25L26 29M19 35Q22 32 25 35" />
          <path fill="#74dfff" stroke="#edfbff" strokeWidth="1.6" d="M37 3Q27 17 37 17Q47 17 37 3Z" />
        </>
      )}
    </svg>
  )
}

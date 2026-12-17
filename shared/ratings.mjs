export const ratingDefaults = { hypeThreshold: 10, flopThreshold: 10 }

export function ratingLevel({ hype, flop }, config) {
  const hot = hype >= (config.hypeThreshold ?? ratingDefaults.hypeThreshold)
  const cold = flop >= (config.flopThreshold ?? ratingDefaults.flopThreshold)
  if (hot && (!cold || hype > flop)) return '夯爆了'
  if (cold && (!hot || flop > hype)) return '拉完了'
  return 'NPC'
}

export const defaultDailyListingLimit = 3
export const maxDailyListingLimit = 1000
export const defaultContributionLevels = [10, 30, 50, 100, 200]
export const frameNames = ['青翠', '蔚蓝', '紫晶', '琥珀', '流光']

export function contributionLevel(count, thresholds = defaultContributionLevels) {
  return thresholds.filter(min => count >= min).length
}

export function listedSitesByUser(applications) {
  const byUser = new Map()
  for (const { submitter, visibility, site } of applications) {
    if (visibility !== 'published' || !site || !submitter) continue
    if (!byUser.has(submitter)) byUser.set(submitter, new Set())
    byUser.get(submitter).add(site)
  }
  return byUser
}

// Beijing time is UTC+8, regardless of the server's local time zone.
export function listingDay(timestamp) {
  return Math.floor((timestamp + 8 * 3600000) / 86400000)
}

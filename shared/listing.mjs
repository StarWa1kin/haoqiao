export const defaultDailyListingLimit = 3
export const maxDailyListingLimit = 1000

// Beijing time is UTC+8, regardless of the server's local time zone.
export function listingDay(timestamp) {
  return Math.floor((timestamp + 8 * 3600000) / 86400000)
}

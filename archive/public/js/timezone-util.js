/**
 * Timezone utilities using native browser Intl and Date APIs.
 */

/**
 * Get the offset of a timezone in minutes at a given date.
 * @param {string} timezone - IANA timezone ID (e.g., 'America/New_York')
 * @param {Date} date - The date to check the offset for
 * @returns {number} Offset in minutes (positive for east of UTC, negative for west)
 */
export function getTimezoneOffset(timezone, date) {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false
    });

    const parts = formatter.formatToParts(date);
    const map = {};
    for (const part of parts) {
      map[part.type] = part.value;
    }

    const year = parseInt(map.year);
    const month = parseInt(map.month) - 1;
    const day = parseInt(map.day);
    const hour = parseInt(map.hour) === 24 ? 0 : parseInt(map.hour);
    const minute = parseInt(map.minute);
    const second = parseInt(map.second);

    const tzTimeUtc = Date.UTC(year, month, day, hour, minute, second);
    const utcTime = Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds()
    );

    return (tzTimeUtc - utcTime) / 60000;
  } catch (e) {
    console.error(`Error calculating timezone offset for ${timezone}:`, e);
    return 0;
  }
}

/**
 * Format a date to local time for a specific timezone.
 * @param {string} timezone - IANA timezone ID
 * @param {Date} date - The date to format
 * @param {boolean} use24Hour - Whether to format in 24-hour style
 * @returns {string} Formatted time string
 */
export function formatLocalTime(timezone, date, use24Hour = false) {
  try {
    return date.toLocaleTimeString('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: !use24Hour
    });
  } catch (e) {
    return date.toLocaleTimeString();
  }
}

/**
 * Format a date to a short local date string for a specific timezone.
 * @param {string} timezone - IANA timezone ID
 * @param {Date} date - The date to format
 * @returns {string} Formatted date string (e.g. "Sunday, June 14")
 */
export function formatLocalDate(timezone, date) {
  try {
    return date.toLocaleDateString('en-US', {
      timeZone: timezone,
      weekday: 'long',
      month: 'short',
      day: 'numeric'
    });
  } catch (e) {
    return date.toLocaleDateString();
  }
}

/**
 * Check if a timezone is currently in Daylight Savings Time (DST) at a given date.
 * We do this by comparing the offset of the given date with the offset in January and July.
 * @param {string} timezone - IANA timezone ID
 * @param {Date} date - The date to check
 * @returns {boolean} True if in DST, false otherwise
 */
export function isTimezoneInDst(timezone, date) {
  const janOffset = getTimezoneOffset(timezone, new Date(date.getFullYear(), 0, 1));
  const julOffset = getTimezoneOffset(timezone, new Date(date.getFullYear(), 6, 1));
  const currentOffset = getTimezoneOffset(timezone, date);
  
  // DST typically has a larger offset than standard time.
  // In the Northern hemisphere, July offset is larger (DST).
  // In the Southern hemisphere, January offset is larger (DST).
  const standardOffset = Math.min(janOffset, julOffset);
  return currentOffset > standardOffset;
}

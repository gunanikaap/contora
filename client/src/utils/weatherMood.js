/**
 * Maps Open-Meteo WMO weather codes + conditions to a Surprise Me mood key.
 * @param {number} weatherCode  WMO weather interpretation code
 * @param {boolean} isDay       true when is_day === 1
 * @param {number} temp         temperature_2m in °C
 * @returns {string} one of the 8 valid mood keys
 */
export function weatherToMood(weatherCode, isDay, temp) {
  // Clear or mainly clear
  if (weatherCode === 0 || weatherCode === 1) {
    if (isDay) return temp > 20 ? 'feel_good' : 'adventure';
    return 'mind_bending';
  }
  // Partly cloudy / overcast
  if (weatherCode === 2 || weatherCode === 3) return 'chill';
  // Fog
  if (weatherCode === 45 || weatherCode === 48) return 'mind_bending';
  // Drizzle / light rain
  if ([51, 53, 55, 61, 63].includes(weatherCode)) return 'chill';
  // Heavy rain / showers
  if ([65, 80, 81, 82].includes(weatherCode)) return 'romantic';
  // Snow
  if ([71, 73, 75, 77, 85, 86].includes(weatherCode)) return 'feel_good';
  // Thunderstorm
  if ([95, 96, 99].includes(weatherCode)) return 'thrilling';
  return 'chill';
}

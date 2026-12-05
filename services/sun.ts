const RAD = Math.PI / 180;

const wrapLongitude = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/**
 * The point on Earth where the sun is directly overhead at the given instant,
 * as [longitude, latitude] in degrees. Uses the low-precision solar position
 * formulas from the Astronomical Almanac, accurate to about 0.01°.
 */
export const getSubsolarPoint = (date: Date): [number, number] => {
  // Days since the J2000.0 epoch
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545.0;

  const meanLongitude = 280.46 + 0.9856474 * n;
  const meanAnomaly = (357.528 + 0.9856003 * n) * RAD;
  const eclipticLongitude =
    (meanLongitude + 1.915 * Math.sin(meanAnomaly) + 0.02 * Math.sin(2 * meanAnomaly)) * RAD;
  const obliquity = (23.439 - 0.0000004 * n) * RAD;

  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLongitude));
  const rightAscension = Math.atan2(
    Math.cos(obliquity) * Math.sin(eclipticLongitude),
    Math.cos(eclipticLongitude)
  );
  // Greenwich mean sidereal time, in degrees
  const siderealTime = 280.46061837 + 360.98564736629 * n;

  return [wrapLongitude(rightAscension / RAD - siderealTime), declination / RAD];
};

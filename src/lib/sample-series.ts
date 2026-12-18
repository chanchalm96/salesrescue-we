export type DayPoint = {
  day: number;
  recovered: number;
  blocked: number;
};

function buildSeries(): DayPoint[] {
  const days: DayPoint[] = [];
  for (let index = 0; index < 30; index += 1) {
    const recovered =
      9800 +
      Math.round(Math.sin(index / 3.4) * 3200 + Math.cos(index / 6) * 1400) +
      (index % 4) * 350;
    const blocked =
      1800 +
      Math.round(Math.cos(index / 2.8) * 700 + Math.sin(index / 5) * 400) +
      (index % 3) * 120;
    days.push({ day: index + 1, recovered, blocked });
  }
  return days;
}

export const sampleDays = buildSeries();

export const sampleDayMax = sampleDays.reduce(
  (max, point) => Math.max(max, point.recovered, point.blocked),
  0,
);

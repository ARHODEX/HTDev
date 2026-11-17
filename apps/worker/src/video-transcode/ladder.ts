export type LadderRung = {
  name: string;
  height: number;
  width: number;
  videoBitrateK: number;
  audioBitrateK: number;
};

const LADDER: LadderRung[] = [
  {
    name: "360p",
    height: 360,
    width: 640,
    videoBitrateK: 800,
    audioBitrateK: 96,
  },
  {
    name: "720p",
    height: 720,
    width: 1280,
    videoBitrateK: 2500,
    audioBitrateK: 128,
  },
  {
    name: "1080p",
    height: 1080,
    width: 1920,
    videoBitrateK: 4500,
    audioBitrateK: 160,
  },
];

/**
 * Never upscale. Always keep at least the lowest rung that fits,
 * or 360p capped to source when source is tiny.
 */
export function selectLadder(sourceHeight: number): LadderRung[] {
  const h = Math.max(1, Math.floor(sourceHeight));
  const fitted = LADDER.filter((r) => r.height <= h + 8);
  if (fitted.length > 0) return fitted;
  return [
    {
      name: "360p",
      height: Math.min(360, h),
      width: Math.max(2, Math.floor((Math.min(360, h) * 16) / 9 / 2) * 2),
      videoBitrateK: 600,
      audioBitrateK: 96,
    },
  ];
}

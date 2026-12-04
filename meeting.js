const atLeast = (version, major, minor) => {
  const [a = 0, b = 0] = String(version ?? "").split(".").map(n => Number.parseInt(n, 10) || 0);
  return a > major || (a === major && b >= minor);
};

const systemAudioMode = (platform, osVersion) =>
  platform === "win32" || (platform === "darwin" && atLeast(osVersion, 14, 2)) ? "loopback" : null;

const displayStreams = async ({ request, isAppUrl, mode, getSources }) => {
  if (!mode || !request.audioRequested || !isAppUrl(request.securityOrigin)) return {};
  if (request.frame) return { video: request.frame, audio: mode };
  const [screen] = await getSources({ types: ["screen"] });
  return screen ? { video: screen, audio: mode } : {};
};

module.exports = { systemAudioMode, displayStreams };

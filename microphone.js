const askForMicrophone = async systemPreferences => {
  const status = systemPreferences.getMediaAccessStatus("microphone");
  if (status === "granted") return true;
  if (status === "not-determined") return systemPreferences.askForMediaAccess("microphone");
  return false;
};

const decidePermission = async ({ permission, mediaTypes, url, platform, systemPreferences, isAppUrl }) => {
  if (permission !== "media") return true;
  if (!isAppUrl(url)) return false;
  if ((mediaTypes ?? []).includes("video")) return false;
  if (platform !== "darwin") return true;
  return askForMicrophone(systemPreferences);
};

module.exports = { askForMicrophone, decidePermission };

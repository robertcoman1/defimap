import opening_hours from "opening_hours";

export function isOpenAt(openingHours, date = new Date()) {
  if (!openingHours) return true;
  if (openingHours.trim() === "24/7") return true;
  try {
    return new opening_hours(openingHours, null, { locale: "ro" }).getState(date);
  } catch {
    return true;
  }
}

export function openAedsAt(aeds, date = new Date()) {
  return aeds.filter((aed) => isOpenAt(aed.openingHours, date));
}

export function availableAedsAt(aeds, date = new Date()) {
  return openAedsAt(aeds.filter((aed) => aed.status === "functional"), date);
}

/**
 * The product renders in Frontends/Shared. A glob, so the prototype still
 * builds while a render is missing.
 */
const found = import.meta.glob<string>("../../../Shared/h9-*-small.webp", {
  eager: true,
  import: "default",
  query: "?inline",
});

const pick = (name: string) =>
  found[`../../../Shared/${name}`] ??
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'%3E%3Cpath d='M110 250V190a90 90 0 0 1 180 0v60' fill='none' stroke='%23888' stroke-width='14'/%3E%3Crect x='86' y='210' width='52' height='110' rx='26' fill='%23777'/%3E%3Crect x='262' y='210' width='52' height='110' rx='26' fill='%23777'/%3E%3C/svg%3E";

export const heroImage = pick("h9-hero-small.webp");
export const sideImage = pick("h9-side-small.webp");

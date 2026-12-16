export const boardPresets = [
  {
    id: "mono",
    name: "Mono",
    normal: ["#e4e4e4", "#767676"],
    high: ["#ffffff", "#494949"],
  },
  {
    id: "walnut",
    name: "Walnut",
    normal: ["#f1dab9", "#a26e4b"],
    high: ["#fff1d9", "#724326"],
  },
  {
    id: "sage",
    name: "Sage",
    normal: ["#e3ebd2", "#718b64"],
    high: ["#f5ffe7", "#3b5f38"],
  },
  {
    id: "ocean",
    name: "Ocean",
    normal: ["#d7e7f2", "#5a7f9d"],
    high: ["#edf7ff", "#2c506f"],
  },
  {
    id: "plum",
    name: "Plum",
    normal: ["#e9dff0", "#886d99"],
    high: ["#faf2ff", "#573963"],
  },
  {
    id: "rose",
    name: "Rose",
    normal: ["#f5dfdb", "#ac696d"],
    high: ["#fff1ee", "#763d46"],
  },
] as const;

export type BoardPreset = (typeof boardPresets)[number];

export function squareColors(preset: BoardPreset, contrast: boolean) {
  const [light, dark] = contrast ? preset.high : preset.normal;
  return { light, dark };
}

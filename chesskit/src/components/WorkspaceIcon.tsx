import { SvgIcon } from "@mui/material";

const paths = {
  settings:
    "M10 2h4l.6 2.7 2 .9 2.4-1.3 2 3.5-2 2v4.4l2 2-2 3.5-2.4-1.3-2 .9L14 22h-4l-.6-2.7-2-.9L5 19.7l-2-3.5 2-2V9.8l-2-2 2-3.5 2.4 1.3 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  first: "M5 5v14M19 6l-9 6 9 6Z",
  previous: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  last: "M19 5v14M5 6l9 6-9 6Z",
  cheat:
    "M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M13 8l-4 5h5l-2 3",
  classic: "M8 19h8l2 2H6ZM9 16c0-3 1-4 1-5a4 4 0 1 1 4 0c0 1 1 2 1 5ZM8 16h8",
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  again: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  draw: "M4 9h16M4 15h16",
  link: "M10 14l4-4M7 12l-2 2a4 4 0 0 0 6 6l3-3M17 12l2-2a4 4 0 0 0-6-6l-3 3",
  copy: "M8 8h12v13H8ZM4 16V4h11",
  flag: "M5 21V4q4-3 8 0t7 0v10q-3 3-7 0t-8 0",
  editor: "M4 16 16 4l4 4L8 20H4ZM13 7l4 4m-5 9h8",
  erase: "M5 17a2 2 0 0 1 0-3L15 4l6 6-10 10H8ZM9 10l6 6M10 20h11",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 6v6l4 2",
  plus: "M12 4v16M4 12h16",
  flip: "M16 4v15l4-4M8 20V5L4 9",
  hint: "M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9Zm1 4h4",
  analysis: "M4 5v14h16M7 15l4-5 3 2 5-6",
  bot: "M12 5V3m-7 9H3m18 0h-2M7 7h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm2 5h.01m5.99 0h.01M10 15h4",
  online:
    "M5 8a9 9 0 0 1 14 0m-11 3a5 5 0 0 1 8 0m-5 3a1.5 1.5 0 0 1 2 0m-1 4h.01",
  target: "M20 12a8 8 0 1 1-8-8m5 8a5 5 0 1 1-5-5m0 5 8-8m-4 0h4v4",
  library: "M4 5h4v14H4zm4 0h4v14H8zm6.2 1.4 3.6-1.1 3.8 12.6-3.6 1.1z",
  upload: "M5 15v4h14v-4M12 15V4m-4 4 4-4 4 4",
  lines: "M4 6h15m-3-3 3 3-3 3M4 12h11m-3-3 3 3-3 3M4 18h7m-3-3 3 3-3 3",
  history: "M4 11a8 8 0 1 1 1.6 6M4 6v5h5m3-4v5l3 2",
  review:
    "M8 5H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M8 3h8v4H8zm1 10 2 2 4-5",
};

export default function WorkspaceIcon({ name }: { name: keyof typeof paths }) {
  return (
    <SvgIcon fontSize="small" aria-hidden="true">
      <path
        d={paths[name]}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </SvgIcon>
  );
}

import { useState } from "react";
import { Avatar } from "@mui/material";

export default function PlayerIcon({
  side,
  compact = false,
  avatarUrl,
  name,
}: {
  side: "w" | "b";
  compact?: boolean;
  avatarUrl?: string;
  name?: string;
}) {
  const [failed, setFailed] = useState(false);
  const photo = failed ? undefined : avatarUrl;
  const white = side === "w";
  const size = compact ? 20 : 36;
  return (
    <Avatar
      role={photo ? undefined : "img"}
      aria-label={photo ? undefined : white ? "White rook" : "Black rook"}
      src={photo}
      alt={name}
      slotProps={{
        img: { referrerPolicy: "no-referrer", onError: () => setFailed(true) },
      }}
      variant="rounded"
      sx={{
        borderRadius: compact ? 1 : 2,
        width: size,
        height: size,
        backgroundColor: white ? "black" : "white",
        color: white ? "white" : "black",
        border: "1px solid",
        borderColor: "divider",
        fontSize: compact ? 14 : 21,
        lineHeight: 1,
      }}
    >
      ♜
    </Avatar>
  );
}

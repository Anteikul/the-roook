import { useQuery } from "@tanstack/react-query";
import { getChessComUserAvatar } from "@/lib/chessCom";
import { Chess } from "chess.js";
import { PrimitiveAtom, useAtomValue } from "jotai";
import { useGameDatabase } from "./useGameDatabase";
import { Player } from "@/types/game";

export const usePlayersData = (
  gameAtom: PrimitiveAtom<Chess>
): { white: Player; black: Player } => {
  const game = useAtomValue(gameAtom);
  const { gameFromUrl } = useGameDatabase();
  const headers = game.getHeaders();

  const headersWhiteName =
    headers.White && headers.White !== "?" ? headers.White : undefined;
  const headersBlackName =
    headers.Black && headers.Black !== "?" ? headers.Black : undefined;

  const whiteName = gameFromUrl?.white?.name || headersWhiteName || "White";
  const blackName = gameFromUrl?.black?.name || headersBlackName || "Black";

  const whiteElo =
    gameFromUrl?.white?.rating || Number(headers.WhiteElo) || undefined;
  const blackElo =
    gameFromUrl?.black?.rating || Number(headers.BlackElo) || undefined;

  // Only identify players on the site that supplied the game. A local
  // nickname may be identical to somebody else's Chess.com username.
  const site = headers.Site && headers.Site !== "?" ? headers.Site : headers.Link;
  const chessCom = /^(?:https?:\/\/)?(?:www\.)?chess\.com(?:[/?#]|$)/i.test(site?.trim() ?? "");
  const whitePhoto = useAvatar(chessCom ? headersWhiteName : undefined);
  const blackPhoto = useAvatar(chessCom ? headersBlackName : undefined);

  return {
    white: { name: whiteName, rating: whiteElo, avatarUrl: whitePhoto },
    black: { name: blackName, rating: blackElo, avatarUrl: blackPhoto },
  };
};

function useAvatar(name?: string) {
  const username = name?.toLowerCase() ?? "";
  const { data } = useQuery({
    queryKey: ["chesscom-avatar", username],
    enabled: /^[a-z0-9_-]{1,50}$/.test(username),
    queryFn: () => getChessComUserAvatar(username),
    staleTime: 15 * 60_000,
    retry: false,
  });
  return data ?? undefined;
}

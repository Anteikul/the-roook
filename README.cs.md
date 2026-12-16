# The Roooook

[Otevřít šachovnici](https://chess.luv.rip/) · [English](README.md)

Šachovnice pro rozbor partií, online hru bez účtu a úpravu pozic. Stockfish běží v prohlížeči. V **Load game** můžeš vložit odkaz na partii z Chess.com nebo Lichess, PGN, FEN i samotné tahy.

V **Analysis** můžeš zapnout **Free move** a táhnout za libovolnou barvu. Pravým tlačítkem myši nakreslíš šipku nebo zrušíš přetahování figurky. Klávesou **F** otočíš desku a šipkami projdeš historii.

## Spuštění na vlastním počítači

Použij Node.js 22 od verze 22.16 a npm.

```sh
git clone https://github.com/Anteikul/the-roook.git
cd the-roook
npm --prefix chesskit ci
npm --prefix online ci
```

V adresáři projektu spusť v jednom terminálu `npm --prefix online start` a ve druhém `npm --prefix chesskit run dev`. Otevři [http://127.0.0.1:3000](http://127.0.0.1:3000). Pro hru za obě strany otevři pozvánku v anonymním okně nebo v jiném profilu prohlížeče.

Pro náhled sestaveného webu s Bashem a Caddy 2 spusť `npm --prefix chesskit run build` a potom `bash scripts/preview.sh`. Náhled běží na [http://127.0.0.1:18419](http://127.0.0.1:18419).

[Podrobnosti o serveru, databázi, testech a licencích](README.md#hosting-and-storage)

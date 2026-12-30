// Chain and source configuration. Read-only public endpoints; no wallet, no keys.
(function (root) {
  "use strict";
  root.SP_CONFIG = {
    siteUrl: "https://sidtheslothx42.github.io/luna-lunc-split-dashboard/",
    govTracker: "https://sidtheslothx42.github.io/terra-governance-tracker/",
    refreshMs: 60000,
    splitDate: "2022-05-28",
    chains: {
      luna: {
        key: "luna", label: "LUNA", name: "Terra", chainId: "phoenix-1",
        lcds: [
          "https://terra-rest.publicnode.com",
          "https://terra-lcd.publicnode.com",
          "https://terra2-api.meshrpc.com",
          "https://terra-api.cosmosrescue.dev:8443"
        ],
        explorer: "https://terrasco.pe/mainnet",
        explorerName: "Terrascope",
        priceId: "terra-luna-2",
        llamaChain: "Terra2"
      },
      lunc: {
        key: "lunc", label: "LUNC", name: "Terra Classic", chainId: "columbus-5",
        lcds: [
          "https://terra-classic-lcd.publicnode.com",
          "https://lcd.terra-classic.hexxagon.io"
        ],
        explorer: "https://finder.terraclassic.community/columbus-5",
        explorerName: "Terra Classic Finder",
        priceId: "terra-luna",
        llamaChain: "Terra"
      }
    }
  };
})(typeof globalThis !== "undefined" ? globalThis : this);

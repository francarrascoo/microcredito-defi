// Si la página se abre en localhost usa la red local de Hardhat; publicada en internet usa Sepolia.
// Las direcciones locales son las que imprime deploy.js en una red recién iniciada.
const ES_LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
window.APP_CONFIG = ES_LOCAL
  ? {
      chainId: 31337,
      red: "Hardhat local",
      token: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
      pool: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
    }
  : {
      chainId: 11155111,
      red: "Sepolia",
      token: "0xCAB22D1CdFb4BAF5Ca51C2b2B7EC41409389Ca51",
      pool: "0xacDc89E495C07D558F451409A35ce7CEe8a5cDaE",
      desdeBloque: 12311341,
      colateral: "0.001",
    };

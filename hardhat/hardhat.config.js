require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

function normalizePrivateKey(value) {
  const key = (value || "").trim();

  if (!key || key === "replace-with-testnet-private-key") {
    return "";
  }

  return key.startsWith("0x") ? key : `0x${key}`;
}

const privateKey = normalizePrivateKey(process.env.PRIVATE_KEY);
const bscTestnetRpcUrl =
  process.env.BSC_TESTNET_RPC_URL || "https://data-seed-prebsc-1-s1.bnbchain.org:8545";

module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
  },
  networks: {
    bscTestnet: {
      url: bscTestnetRpcUrl,
      chainId: 97,
      accounts: privateKey ? [privateKey] : []
    }
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts"
  }
};

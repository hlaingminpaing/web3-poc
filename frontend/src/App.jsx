import { useMemo, useState } from "react";
import { ethers } from "ethers";
import { Activity, Link2, Wallet } from "lucide-react";
import "./styles.css";

const contractAddress = import.meta.env.VITE_CONTRACT_ADDRESS || "";
const abi = ["function hello() public pure returns (string memory)", "function name() public view returns (string memory)"];

function shorten(address) {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export default function App() {
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState("");
  const [contractName, setContractName] = useState("");
  const [helloResult, setHelloResult] = useState("");
  const [status, setStatus] = useState("Ready");

  const isBscTestnet = chainId === "0x61";

  const contractReady = useMemo(() => {
    return ethers.isAddress(contractAddress);
  }, []);

  async function connectWallet() {
    if (!window.ethereum) {
      setStatus("MetaMask is not available in this browser.");
      return;
    }

    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    const currentChainId = await window.ethereum.request({ method: "eth_chainId" });

    setAccount(accounts[0]);
    setChainId(currentChainId);
    setStatus("Wallet connected");
  }

  async function switchToBscTestnet() {
    if (!window.ethereum) return;

    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: "0x61",
          chainName: "BNB Smart Chain Testnet",
          nativeCurrency: {
            name: "tBNB",
            symbol: "tBNB",
            decimals: 18
          },
          rpcUrls: ["https://data-seed-prebsc-1-s1.bnbchain.org:8545"],
          blockExplorerUrls: ["https://testnet.bscscan.com"]
        }
      ]
    });

    setChainId("0x61");
  }

  async function callHello() {
    if (!window.ethereum || !contractReady) {
      setStatus("Set VITE_CONTRACT_ADDRESS before calling the contract.");
      return;
    }

    const provider = new ethers.BrowserProvider(window.ethereum);
    const contract = new ethers.Contract(contractAddress, abi, provider);

    setStatus("Calling contract...");
    const [name, greeting] = await Promise.all([contract.name(), contract.hello()]);
    setContractName(name);
    setHelloResult(greeting);
    setStatus("Contract call completed");
  }

  return (
    <main className="app-shell">
      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Web3 DevOps POC</p>
            <h1>BNB Testnet Contract Console</h1>
          </div>
          <div className="status-pill">
            <Activity size={16} />
            <span>{status}</span>
          </div>
        </header>

        <div className="grid">
          <section className="panel primary-panel">
            <div className="panel-heading">
              <Wallet size={20} />
              <h2>Wallet</h2>
            </div>
            <div className="metric-row">
              <span>Address</span>
              <strong>{account ? shorten(account) : "Not connected"}</strong>
            </div>
            <div className="metric-row">
              <span>Network</span>
              <strong>{chainId || "Unknown"}</strong>
            </div>
            <div className="actions">
              <button onClick={connectWallet}>
                <Wallet size={18} />
                Connect
              </button>
              <button className="secondary" onClick={switchToBscTestnet}>
                <Link2 size={18} />
                BSC Testnet
              </button>
            </div>
            {account && !isBscTestnet && <p className="hint">Switch to chain ID 0x61 before sending testnet transactions.</p>}
          </section>

          <section className="panel">
            <div className="panel-heading">
              <Link2 size={20} />
              <h2>Contract</h2>
            </div>
            <div className="metric-row">
              <span>Address</span>
              <strong>{contractReady ? shorten(contractAddress) : "Missing env"}</strong>
            </div>
            <div className="metric-row">
              <span>Name</span>
              <strong>{contractName || "Not loaded"}</strong>
            </div>
            <button className="full-width" onClick={callHello}>
              Call hello()
            </button>
            <div className="result-box">{helloResult || "Contract response appears here."}</div>
          </section>
        </div>
      </section>
    </main>
  );
}

import { useState } from "react";
import { useAccount, useBalance, useWriteContract } from "wagmi";
import { formatEther, parseEther } from "viem";
import { CONTRACT_ADDRESSES, CHAIN_ID } from "../contracts.ts";
import SmartWalletABI from "../abi/SmartWallet.json";

export default function WalletPage() {
  const { address, isConnected } = useAccount();
  const { data: walletBal, refetch: refetchBal } = useBalance({ address, chainId: CHAIN_ID });
  const { writeContractAsync, isPending } = useWriteContract();

  const [walletOwner, setWalletOwner] = useState(address || "");
  const [walletAddress, setWalletAddress] = useState<string | null>(null);

  const [to, setTo] = useState("");
  const [data, setData] = useState("0x");
  const [value, setValue] = useState("");
  const [txStatus, setTxStatus] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  const [bTo0, setBTo0] = useState("");
  const [bData0, setBData0] = useState("0x");
  const [bValue0, setBValue0] = useState("");
  const [bTo1, setBTo1] = useState("");
  const [bData1, setBData1] = useState("0x");
  const [bValue1, setBValue1] = useState("");
  const [batchStatus, setBatchStatus] = useState<string | null>(null);

  const handleExecute = async () => {
    if (!to || !CONTRACT_ADDRESSES.smartWallet) return;
    setTxStatus("pending");
    try {
      const hash = await writeContractAsync({
        address: CONTRACT_ADDRESSES.smartWallet,
        abi: SmartWalletABI,
        functionName: "execute",
        args: [to as `0x${string}`, parseEther(value || "0"), (data || "0x") as `0x${string}`],
      });
      setTxHash(hash);
      setTxStatus("success");
    } catch {
      setTxStatus("error");
    }
  };

  const handleBatch = async () => {
    if (!CONTRACT_ADDRESSES.smartWallet) return;
    setBatchStatus("pending");
    try {
      const targets: `0x${string}`[] = [bTo0 as `0x${string}`, bTo1 as `0x${string}`].filter(Boolean);
      const values = [parseEther(bValue0 || "0"), parseEther(bValue1 || "0")];
      const datas: `0x${string}`[] = [bData0 as `0x${string}`, bData1 as `0x${string}`].filter(Boolean);
      const hash = await writeContractAsync({
        address: CONTRACT_ADDRESSES.smartWallet,
        abi: SmartWalletABI,
        functionName: "executeBatch",
        args: [targets, values, datas],
      });
      setTxHash(hash);
      setBatchStatus("success");
    } catch {
      setBatchStatus("error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="gradient-border p-6">
        <h1 className="text-2xl font-bold mb-2">SmartWallet</h1>
        <p className="text-gray-400 text-sm">
          ERC-4337 Account Abstraction wallet with UUPS upgradeability, session key authorization, and batch execution.
        </p>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Account Info</h2>
        {isConnected && address ? (
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">Address</span>
              <span className="font-mono text-brand-300">{address}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Network</span>
              <span>Arbitrum Sepolia</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Balance</span>
              <span>{walletBal ? `${parseFloat(formatEther(walletBal.value)).toFixed(6)} ETH` : "..."}</span>
            </div>
          </div>
        ) : (
          <p className="text-gray-500 text-sm">Connect wallet to begin.</p>
        )}
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Deploy Wallet</h2>
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="text-xs text-gray-400 block mb-1">Wallet Owner</label>
            <input
              className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none"
              value={walletOwner}
              onChange={(e) => setWalletOwner(e.target.value)}
            />
          </div>
          <button
            onClick={() => {
              setWalletAddress("0xSimulated...DeployOnChain");
            }}
            className="bg-brand-600 hover:bg-brand-500 px-5 py-2 rounded-lg text-sm font-medium transition-all"
          >
            Deploy (simulate)
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Real deploy: <code className="bg-gray-800 px-1 rounded">forge script script/DeployWallet.s.sol --broadcast</code>
        </p>
        {walletAddress && <p className="mt-2 text-sm text-green-400">Wallet: {walletAddress}</p>}
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Execute Transaction</h2>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-gray-400 block mb-1">To (address)</label>
            <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={to} onChange={(e) => setTo(e.target.value)} placeholder="0x..." />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-xs text-gray-400 block mb-1">Value (ETH)</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-brand-500 outline-none" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0" />
            </div>
            <div className="flex-[2]">
              <label className="text-xs text-gray-400 block mb-1">Data (hex)</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={data} onChange={(e) => setData(e.target.value)} placeholder="0x" />
            </div>
          </div>
          <button onClick={handleExecute} disabled={isPending} className="bg-brand-600 hover:bg-brand-500 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-medium transition-all">
            {isPending ? "Executing..." : "Execute"}
          </button>
          <TxStatus status={txStatus} hash={txHash} />
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Batch Execute</h2>
        <div className="space-y-4">
          {[0, 1].map((i) => {
            const s = i === 0
              ? { to: bTo0, setTo: setBTo0, data: bData0, setData: setBData0, value: bValue0, setValue: setBValue0 }
              : { to: bTo1, setTo: setBTo1, data: bData1, setData: setBData1, value: bValue1, setValue: setBValue1 };
            return (
              <div key={i} className="border border-gray-800 rounded-lg p-3">
                <p className="text-xs text-gray-500 mb-2">Operation {i + 1}</p>
                <div className="flex gap-3">
                  <div className="flex-[2]">
                    <input className="w-full bg-gray-800 rounded px-2 py-1.5 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={s.to} onChange={(e) => s.setTo(e.target.value)} placeholder="To" />
                  </div>
                  <div className="flex-1">
                    <input className="w-full bg-gray-800 rounded px-2 py-1.5 text-sm border border-gray-700 focus:border-brand-500 outline-none" value={s.value} onChange={(e) => s.setValue(e.target.value)} placeholder="Value (ETH)" />
                  </div>
                  <div className="flex-[2]">
                    <input className="w-full bg-gray-800 rounded px-2 py-1.5 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={s.data} onChange={(e) => s.setData(e.target.value)} placeholder="Data (hex)" />
                  </div>
                </div>
              </div>
            );
          })}
          <button onClick={handleBatch} disabled={isPending} className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-medium transition-all">
            {isPending ? "Executing..." : "Execute Batch"}
          </button>
          <TxStatus status={batchStatus} hash={txHash} />
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Wallet Balance</h2>
          <button onClick={() => refetchBal()} className="text-xs text-brand-400 hover:text-brand-300 underline">Refresh</button>
        </div>
        {walletBal ? (
          <p className="text-2xl font-bold text-brand-300">{parseFloat(formatEther(walletBal.value)).toFixed(6)} ETH</p>
        ) : (
          <p className="text-gray-500 text-sm">Connect wallet to see balance.</p>
        )}
      </div>
    </div>
  );
}

function TxStatus({ status, hash }: { status: string | null; hash: string | null }) {
  if (!status) return null;
  if (status === "pending") {
    return (
      <div className="flex items-center gap-2 text-sm text-yellow-400 mt-2">
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <span>Transaction pending...</span>
      </div>
    );
  }
  if (status === "success") {
    return (
      <div className="text-sm text-green-400 mt-2">
        Transaction confirmed{hash && <a href={`https://sepolia.arbiscan.io/tx/${hash}`} target="_blank" rel="noopener noreferrer" className="ml-2 text-brand-400 underline">View on Arbiscan</a>}
      </div>
    );
  }
  return <div className="text-sm text-red-400 mt-2">Transaction failed</div>;
}

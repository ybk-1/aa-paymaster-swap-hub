import { useState } from "react";
import { useAccount, useWriteContract } from "wagmi";
import { parseEther } from "viem";
import { CONTRACT_ADDRESSES } from "../contracts.ts";
import SwapHubABI from "../abi/SwapHub.json";

const QUICK_TOKENS = [
  { symbol: "USDC", address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
  { symbol: "WETH", address: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1", decimals: 18 },
  { symbol: "ARB", address: "0x912CE59144291b120C8FC5b2D02DA49c7Ef0e1E3", decimals: 18 },
  { symbol: "DAI", address: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", decimals: 18 },
];

export default function SwapPage() {
  const { address } = useAccount();
  const { writeContractAsync, isPending } = useWriteContract();

  const [tokenIn, setTokenIn] = useState("");
  const [tokenOut, setTokenOut] = useState("");
  const [amountIn, setAmountIn] = useState("");
  const [minAmountOut, setMinAmountOut] = useState("");
  const [slippage, setSlippage] = useState("0.5");
  const [swapStatus, setSwapStatus] = useState<string | null>(null);
  const [swapTxHash, setSwapTxHash] = useState<string | null>(null);

  const handleSwap = async () => {
    if (!tokenIn || !tokenOut || !amountIn || !CONTRACT_ADDRESSES.swapHub) return;
    setSwapStatus("pending");
    try {
      const hash = await writeContractAsync({
        address: CONTRACT_ADDRESSES.swapHub,
        abi: SwapHubABI,
        functionName: "executeSwap",
        args: [tokenIn as `0x${string}`, tokenOut as `0x${string}`, parseEther(amountIn), parseEther(minAmountOut || "0"), address],
      });
      setSwapTxHash(hash);
      setSwapStatus("success");
    } catch {
      setSwapStatus("error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="gradient-border p-6">
        <h1 className="text-2xl font-bold mb-2">Swap Hub</h1>
        <p className="text-gray-400 text-sm">DEX aggregation router integrating Uniswap V3 for ERC-4337 compatible token swaps.</p>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Execute Swap</h2>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-gray-400 block mb-1">Token In (address)</label>
            <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={tokenIn} onChange={(e) => setTokenIn(e.target.value)} placeholder="0x..." />
          </div>
          <div>
            <label className="text-xs text-gray-400 block mb-1">Token Out (address)</label>
            <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={tokenOut} onChange={(e) => setTokenOut(e.target.value)} placeholder="0x..." />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-gray-400 block mb-1">Amount In</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-brand-500 outline-none" value={amountIn} onChange={(e) => setAmountIn(e.target.value)} placeholder="0.0" type="number" />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Min Amount Out</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-brand-500 outline-none" value={minAmountOut} onChange={(e) => setMinAmountOut(e.target.value)} placeholder="0.0" type="number" />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Slippage (%)</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-brand-500 outline-none" value={slippage} onChange={(e) => setSlippage(e.target.value)} />
            </div>
          </div>
          <button onClick={handleSwap} disabled={isPending} className="bg-brand-600 hover:bg-brand-500 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-medium transition-all">
            {isPending ? "Swapping..." : "Swap"}
          </button>
          {swapStatus === "pending" && (
            <div className="flex items-center gap-2 text-sm text-yellow-400">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
              Swap in progress...
            </div>
          )}
          {swapStatus === "success" && swapTxHash && <p className="text-sm text-green-400">Swap executed <a href={`https://sepolia.arbiscan.io/tx/${swapTxHash}`} target="_blank" rel="noopener noreferrer" className="text-brand-400 underline">View on Arbiscan</a></p>}
          {swapStatus === "error" && <p className="text-sm text-red-400">Swap failed.</p>}
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Common Tokens (Arbitrum)</h2>
        <div className="flex flex-wrap gap-2">
          {QUICK_TOKENS.map((t) => (
            <button key={t.symbol} onClick={() => setTokenIn(t.address)} className="bg-gray-800 hover:bg-gray-700 border border-gray-700 px-3 py-2 rounded-lg text-sm transition-all">
              <span className="font-bold text-brand-300">{t.symbol}</span>
              <span className="text-gray-500 ml-2 text-xs">{t.address.slice(0, 6)}...{t.address.slice(-4)}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-gray-500 mt-3">These are Arbitrum mainnet addresses. Use corresponding testnet tokens on Sepolia.</p>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">UserOp Swap Flow</h2>
        <div className="bg-gray-950 rounded-lg p-4 text-xs font-mono text-gray-300">
          <pre>{`┌─────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│  User   │───→│ Bundler  │───→│ EntryPt  │───→│ SwapHub  │
│Signs Op │    │ Submits  │    │Validates │    │ Routes   │
└─────────┘    └──────────┘    └──────────┘    └────┬─────┘
                                                     │
               ┌──────────┐    ┌──────────┐          │
               │  Tokens  │←───│ Uniswap  │←─────────┘
               │Arrive in │    │  V3 Pool │
               │ Wallet   │    └──────────┘
               └──────────┘`}</pre>
        </div>
      </div>
    </div>
  );
}

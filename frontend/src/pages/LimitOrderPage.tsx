import { useState } from "react";
import { useAccount, useSignTypedData, useWriteContract } from "wagmi";
import { parseEther } from "viem";
import { CONTRACT_ADDRESSES } from "../contracts.ts";
import LimitOrderBookABI from "../abi/LimitOrderBook.json";

const EIP712_ORDER_TYPES = {
  Order: [
    { name: "maker", type: "address" },
    { name: "tokenIn", type: "address" },
    { name: "tokenOut", type: "address" },
    { name: "amountIn", type: "uint256" },
    { name: "minAmountOut", type: "uint256" },
    { name: "expiry", type: "uint256" },
  ],
} as const;

interface Order {
  id: number;
  maker: string;
  tokenIn: string;
  tokenOut: string;
  amountIn: string;
  minAmountOut: string;
  filled: string;
  status: "open" | "filled" | "cancelled" | "expired";
}

const MOCK_ORDERS: Order[] = [
  { id: 1, maker: "0x1234...5678", tokenIn: "USDC", tokenOut: "WETH", amountIn: "1000", minAmountOut: "0.35", filled: "400", status: "open" },
  { id: 2, maker: "0xabcd...ef01", tokenIn: "WETH", tokenOut: "ARB", amountIn: "5", minAmountOut: "12500", filled: "12500", status: "filled" },
  { id: 3, maker: "0x9876...5432", tokenIn: "ARB", tokenOut: "DAI", amountIn: "10000", minAmountOut: "8500", filled: "3000", status: "open" },
  { id: 4, maker: "0xdef0...1234", tokenIn: "DAI", tokenOut: "USDC", amountIn: "5000", minAmountOut: "4975", filled: "0", status: "cancelled" },
];

export default function LimitOrderPage() {
  const { address } = useAccount();
  const { signTypedDataAsync, isPending: signing } = useSignTypedData();
  const { writeContractAsync, isPending: writing } = useWriteContract();

  const [tokenIn, setTokenIn] = useState("");
  const [tokenOut, setTokenOut] = useState("");
  const [amountIn, setAmountIn] = useState("");
  const [minAmountOut, setMinAmountOut] = useState("");
  const [expiry, setExpiry] = useState("");
  const [signature, setSignature] = useState<string | null>(null);
  const [createStatus, setCreateStatus] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>(MOCK_ORDERS);

  const handleSignOrder = async () => {
    if (!address) return;
    setCreateStatus("pending");
    try {
      const sig = await signTypedDataAsync({
        types: EIP712_ORDER_TYPES,
        primaryType: "Order",
        domain: {
          name: "LimitOrderBook",
          version: "1",
          chainId: 421614,
          verifyingContract: CONTRACT_ADDRESSES.limitOrderBook,
        },
        message: {
          maker: address,
          tokenIn: tokenIn as `0x${string}`,
          tokenOut: tokenOut as `0x${string}`,
          amountIn: parseEther(amountIn || "0"),
          minAmountOut: parseEther(minAmountOut || "0"),
          expiry: BigInt(expiry || "0"),
        },
      });
      setSignature(sig);
      setCreateStatus("signed");
    } catch {
      setCreateStatus("error");
    }
  };

  const handleCancel = async (orderId: number) => {
    if (!CONTRACT_ADDRESSES.limitOrderBook) return;
    try {
      await writeContractAsync({
        address: CONTRACT_ADDRESSES.limitOrderBook,
        abi: LimitOrderBookABI,
        functionName: "cancelOrder",
        args: [BigInt(orderId)],
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: "cancelled" as const } : o)));
    } catch {}
  };

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      open: "bg-green-900/50 text-green-400",
      filled: "bg-blue-900/50 text-blue-400",
      cancelled: "bg-red-900/50 text-red-400",
      expired: "bg-yellow-900/50 text-yellow-400",
    };
    return <span className={`text-xs px-2 py-0.5 rounded-full ${styles[status] || "bg-gray-800 text-gray-400"}`}>{status.charAt(0).toUpperCase() + status.slice(1)}</span>;
  };

  return (
    <div className="space-y-6">
      <div className="gradient-border p-6">
        <h1 className="text-2xl font-bold mb-2">Limit Order Book</h1>
        <p className="text-gray-400 text-sm">On-chain limit orders with EIP-712 signed creation, partial fills, and full order lifecycle.</p>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Create Order</h2>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-400 block mb-1">Token In (address)</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={tokenIn} onChange={(e) => setTokenIn(e.target.value)} placeholder="0x..." />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Token Out (address)</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={tokenOut} onChange={(e) => setTokenOut(e.target.value)} placeholder="0x..." />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-gray-400 block mb-1">Amount In</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-brand-500 outline-none" value={amountIn} onChange={(e) => setAmountIn(e.target.value)} placeholder="0.0" type="number" />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Limit Price (Min Out)</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-brand-500 outline-none" value={minAmountOut} onChange={(e) => setMinAmountOut(e.target.value)} placeholder="0.0" type="number" />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Expiry (epoch)</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={expiry} onChange={(e) => setExpiry(e.target.value)} placeholder="Unix timestamp" />
            </div>
          </div>
          <button onClick={handleSignOrder} disabled={signing || !address} className="bg-brand-600 hover:bg-brand-500 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-medium transition-all">
            {signing ? "Signing..." : "Sign & Create Order"}
          </button>
          {createStatus === "pending" && <p className="text-sm text-yellow-400">Waiting for signature...</p>}
          {createStatus === "signed" && signature && (
            <div className="mt-3 p-3 bg-gray-800 rounded-lg">
              <p className="text-xs text-gray-400 mb-1">Order Signature:</p>
              <p className="text-xs font-mono text-green-400 break-all">{signature}</p>
              <p className="text-xs text-gray-500 mt-2">Submit with <code className="bg-gray-700 px-1 rounded">fillOrder</code> on-chain.</p>
            </div>
          )}
          {createStatus === "error" && <p className="text-sm text-red-400">Signing failed.</p>}
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Open Orders</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-500 text-xs border-b border-gray-800">
                <th className="text-left py-2 px-2">ID</th>
                <th className="text-left py-2 px-2">Maker</th>
                <th className="text-left py-2 px-2">Pair</th>
                <th className="text-right py-2 px-2">Amount</th>
                <th className="text-right py-2 px-2">Limit</th>
                <th className="text-right py-2 px-2">Filled</th>
                <th className="text-center py-2 px-2">Status</th>
                <th className="text-center py-2 px-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                  <td className="py-3 px-2 font-mono text-gray-400">{order.id}</td>
                  <td className="py-3 px-2 font-mono text-gray-300 text-xs">{order.maker}</td>
                  <td className="py-3 px-2"><span className="text-brand-300">{order.tokenIn}</span><span className="text-gray-600 mx-1">/</span><span className="text-purple-300">{order.tokenOut}</span></td>
                  <td className="py-3 px-2 text-right">{order.amountIn}</td>
                  <td className="py-3 px-2 text-right">{order.minAmountOut}</td>
                  <td className="py-3 px-2 text-right">{order.filled}</td>
                  <td className="py-3 px-2 text-center">{statusBadge(order.status)}</td>
                  <td className="py-3 px-2 text-center">
                    {order.status === "open" && <button onClick={() => handleCancel(order.id)} disabled={writing} className="text-xs text-red-400 hover:text-red-300 underline">Cancel</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-3">How It Works</h2>
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div className="p-3 bg-gray-800 rounded-lg">
            <p className="font-medium text-brand-300 mb-1">1. Maker Signs</p>
            <p className="text-gray-400 text-xs">Maker creates an EIP-712 signed order specifying tokens, amount, limit price, and expiry.</p>
          </div>
          <div className="p-3 bg-gray-800 rounded-lg">
            <p className="font-medium text-brand-300 mb-1">2. Taker Fills</p>
            <p className="text-gray-400 text-xs">Anyone can fill the order by submitting it on-chain. Partial fills supported.</p>
          </div>
          <div className="p-3 bg-gray-800 rounded-lg">
            <p className="font-medium text-brand-300 mb-1">3. Settle</p>
            <p className="text-gray-400 text-xs">Tokens swapped atomically. Maker can cancel anytime before full fill.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

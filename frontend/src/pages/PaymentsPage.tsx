import { useState } from "react";
import { useAccount, useWriteContract } from "wagmi";
import { formatEther, parseEther } from "viem";
import { CONTRACT_ADDRESSES } from "../contracts.ts";
import PaymentSplitterABI from "../abi/PaymentSplitter.json";
import StreamingPaymentABI from "../abi/StreamingPayment.json";

export default function PaymentsPage() {
  const [activeSubTab, setActiveSubTab] = useState<"splitter" | "streaming">("splitter");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="gradient-border p-6">
        <h1 className="text-2xl font-bold mb-2">Payment Protocols</h1>
        <p className="text-gray-400 text-sm">
          Multi-party payment splitting and continuous token streaming.
        </p>
      </div>

      {/* Sub Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setActiveSubTab("splitter")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeSubTab === "splitter"
              ? "bg-brand-600/20 text-brand-300 border border-brand-500/30"
              : "text-gray-400 hover:text-gray-200 bg-gray-900"
          }`}
        >
          Payment Splitter
        </button>
        <button
          onClick={() => setActiveSubTab("streaming")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeSubTab === "streaming"
              ? "bg-brand-600/20 text-brand-300 border border-brand-500/30"
              : "text-gray-400 hover:text-gray-200 bg-gray-900"
          }`}
        >
          Streaming Payment
        </button>
      </div>

      {activeSubTab === "splitter" ? (
        <PaymentSplitterSection />
      ) : (
        <StreamingSection />
      )}
    </div>
  );
}

function PaymentSplitterSection() {
  const { address } = useAccount();
  const { writeContractAsync, isPending } = useWriteContract();

  const [splitMode, setSplitMode] = useState<"PROPORTIONAL" | "FIXED">("PROPORTIONAL");
  const [recipientAddr, setRecipientAddr] = useState("");
  const [recipientShares, setRecipientShares] = useState("");
  const [recipients, setRecipients] = useState<{ addr: string; shares: string }[]>([]);
  const [payToken, setPayToken] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payStatus, setPayStatus] = useState<string | null>(null);
  const [claimAddr, setClaimAddr] = useState("");
  const [claimToken, setClaimToken] = useState("");
  const [claimStatus, setClaimStatus] = useState<string | null>(null);

  const addRecipient = () => {
    if (!recipientAddr || !recipientShares) return;
    setRecipients((prev) => [...prev, { addr: recipientAddr, shares: recipientShares }]);
    setRecipientAddr("");
    setRecipientShares("");
  };

  const handlePay = async () => {
    if (!CONTRACT_ADDRESSES.paymentSplitter) return;
    setPayStatus("pending");
    try {
      if (!payToken) {
        await writeContractAsync({
          address: CONTRACT_ADDRESSES.paymentSplitter,
          abi: PaymentSplitterABI,
          functionName: "payETH",
          value: parseEther(payAmount || "0"),
        });
      } else {
        await writeContractAsync({
          address: CONTRACT_ADDRESSES.paymentSplitter,
          abi: PaymentSplitterABI,
          functionName: "payToken",
          args: [payToken as `0x${string}`, parseEther(payAmount || "0")],
        });
      }
      setPayStatus("success");
    } catch {
      setPayStatus("error");
    }
  };

  const handleClaim = async () => {
    if (!CONTRACT_ADDRESSES.paymentSplitter || !claimAddr) return;
    setClaimStatus("pending");
    try {
      await writeContractAsync({
        address: CONTRACT_ADDRESSES.paymentSplitter,
        abi: PaymentSplitterABI,
        functionName: "release",
        args: [
          (claimToken || "0x0000000000000000000000000000000000000000") as `0x${string}`,
          claimAddr as `0x${string}`,
        ],
      });
      setClaimStatus("success");
    } catch {
      setClaimStatus("error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-3">Overview</h2>
        <p className="text-gray-400 text-sm">
          Split payments among multiple recipients proportionally (basis points) or by
          fixed amounts. Pull-based claiming model: recipients claim their share when ready.
        </p>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Configuration</h2>
          <span className="text-xs px-2 py-0.5 rounded-full bg-brand-900/50 text-brand-300">
            {splitMode}
          </span>
        </div>
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setSplitMode("PROPORTIONAL")}
            className={`text-xs px-3 py-1.5 rounded-lg ${
              splitMode === "PROPORTIONAL"
                ? "bg-brand-600 text-white"
                : "bg-gray-800 text-gray-400"
            }`}
          >
            Proportional
          </button>
          <button
            onClick={() => setSplitMode("FIXED")}
            className={`text-xs px-3 py-1.5 rounded-lg ${
              splitMode === "FIXED"
                ? "bg-brand-600 text-white"
                : "bg-gray-800 text-gray-400"
            }`}
          >
            Fixed Amount
          </button>
        </div>
        <div className="flex gap-2 items-end">
          <div className="flex-1">
            <label className="text-xs text-gray-400 block mb-1">Recipient Address</label>
            <input
              className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none"
              value={recipientAddr}
              onChange={(e) => setRecipientAddr(e.target.value)}
              placeholder="0x..."
            />
          </div>
          <div className="w-32">
            <label className="text-xs text-gray-400 block mb-1">
              {splitMode === "PROPORTIONAL" ? "Shares (bps)" : "Amount (ETH)"}
            </label>
            <input
              className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-brand-500 outline-none"
              value={recipientShares}
              onChange={(e) => setRecipientShares(e.target.value)}
              placeholder={splitMode === "PROPORTIONAL" ? "e.g. 5000" : "0.0"}
            />
          </div>
          <button
            onClick={addRecipient}
            className="bg-gray-700 hover:bg-gray-600 px-4 py-2 rounded-lg text-sm transition-all"
          >
            Add
          </button>
        </div>
        {recipients.length > 0 && (
          <div className="mt-4 space-y-2">
            {recipients.map((r, i) => (
              <div key={i} className="flex items-center justify-between bg-gray-800 rounded-lg px-3 py-2 text-sm">
                <span className="font-mono text-gray-300">{r.addr}</span>
                <span className="text-brand-300 font-mono">{r.shares}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Pay</h2>
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="text-xs text-gray-400 block mb-1">Token (empty = ETH)</label>
            <input
              className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none"
              value={payToken}
              onChange={(e) => setPayToken(e.target.value)}
              placeholder="0x... (empty for ETH)"
            />
          </div>
          <div className="w-40">
            <label className="text-xs text-gray-400 block mb-1">Amount</label>
            <input
              className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-brand-500 outline-none"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              placeholder="0.0"
              type="number"
            />
          </div>
          <button
            onClick={handlePay}
            disabled={isPending}
            className="bg-brand-600 hover:bg-brand-500 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-medium transition-all"
          >
            {isPending ? "Processing..." : payToken ? "Pay Token" : "Pay ETH"}
          </button>
        </div>
        {payStatus === "success" && <p className="mt-2 text-sm text-green-400">✓ Payment sent</p>}
        {payStatus === "error" && <p className="mt-2 text-sm text-red-400">✗ Payment failed</p>}
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Claim</h2>
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="text-xs text-gray-400 block mb-1">Recipient</label>
            <input
              className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none"
              value={claimAddr}
              onChange={(e) => setClaimAddr(e.target.value)}
              placeholder="0x..."
            />
          </div>
          <div className="flex-1">
            <label className="text-xs text-gray-400 block mb-1">Token (empty = ETH)</label>
            <input
              className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none"
              value={claimToken}
              onChange={(e) => setClaimToken(e.target.value)}
              placeholder="0x..."
            />
          </div>
          <button
            onClick={handleClaim}
            disabled={isPending || !claimAddr}
            className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-medium transition-all"
          >
            {isPending ? "Claiming..." : "Claim"}
          </button>
        </div>
        {claimStatus === "success" && <p className="mt-2 text-sm text-green-400">✓ Claimed successfully</p>}
        {claimStatus === "error" && <p className="mt-2 text-sm text-red-400">✗ Claim failed</p>}
      </div>
    </div>
  );
}

function StreamingSection() {
  const { address } = useAccount();
  const { writeContractAsync, isPending } = useWriteContract();

  const [recipient, setRecipient] = useState("");
  const [tokenAddr, setTokenAddr] = useState("");
  const [ratePerSec, setRatePerSec] = useState("");
  const [createStatus, setCreateStatus] = useState<string | null>(null);
  const [withdrawStatus, setWithdrawStatus] = useState<string | null>(null);
  const [calcDuration, setCalcDuration] = useState("3600");

  const handleCreateStream = async () => {
    if (!CONTRACT_ADDRESSES.streamingPayment || !recipient || !ratePerSec) return;
    setCreateStatus("pending");
    try {
      await writeContractAsync({
        address: CONTRACT_ADDRESSES.streamingPayment,
        abi: StreamingPaymentABI,
        functionName: "createStream",
        args: [
          recipient as `0x${string}`,
          (tokenAddr || "0x0000000000000000000000000000000000000000") as `0x${string}`,
          parseEther(ratePerSec),
        ],
      });
      setCreateStatus("success");
    } catch {
      setCreateStatus("error");
    }
  };

  const handleWithdraw = async () => {
    if (!CONTRACT_ADDRESSES.streamingPayment) return;
    setWithdrawStatus("pending");
    try {
      await writeContractAsync({
        address: CONTRACT_ADDRESSES.streamingPayment,
        abi: StreamingPaymentABI,
        functionName: "withdraw",
      });
      setWithdrawStatus("success");
    } catch {
      setWithdrawStatus("error");
    }
  };

  const accruedFromRate = (() => {
    if (!ratePerSec || !calcDuration) return "0";
    try {
      return formatEther(parseEther(ratePerSec) * BigInt(calcDuration));
    } catch {
      return "0";
    }
  })();

  return (
    <div className="space-y-6">
      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-3">Overview</h2>
        <p className="text-gray-400 text-sm">
          Continuous per-second token streaming. Real-time accrual calculation.
          Sender can cancel anytime with pro-rata refund to sender.
        </p>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Create Stream</h2>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-gray-400 block mb-1">Sender (connected wallet)</label>
            <input
              className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 outline-none"
              value={address || ""}
              disabled
            />
          </div>
          <div>
            <label className="text-xs text-gray-400 block mb-1">Recipient</label>
            <input
              className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="0x..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-400 block mb-1">Token (empty = ETH)</label>
              <input
                className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none"
                value={tokenAddr}
                onChange={(e) => setTokenAddr(e.target.value)}
                placeholder="0x..."
              />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Rate (ETH/sec)</label>
              <input
                className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-brand-500 outline-none"
                value={ratePerSec}
                onChange={(e) => setRatePerSec(e.target.value)}
                placeholder="0.0001"
                type="number"
              />
            </div>
          </div>
          <button
            onClick={handleCreateStream}
            disabled={isPending}
            className="bg-brand-600 hover:bg-brand-500 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-medium transition-all"
          >
            {isPending ? "Creating..." : "Start Stream"}
          </button>
          {createStatus === "success" && <p className="text-sm text-green-400">✓ Stream created</p>}
          {createStatus === "error" && <p className="text-sm text-red-400">✗ Failed to create stream</p>}
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Accrual Calculator</h2>
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="text-xs text-gray-400 block mb-1">Rate (ETH/sec)</label>
            <input
              className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-brand-500 outline-none"
              value={ratePerSec}
              onChange={(e) => setRatePerSec(e.target.value)}
              placeholder="0.0001"
            />
          </div>
          <div className="flex-1">
            <label className="text-xs text-gray-400 block mb-1">Duration (seconds)</label>
            <input
              className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-brand-500 outline-none"
              value={calcDuration}
              onChange={(e) => setCalcDuration(e.target.value)}
              type="number"
            />
          </div>
          <div className="flex-1">
            <label className="text-xs text-gray-400 block mb-1">Total Accrued</label>
            <div className="bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono text-brand-300">
              {accruedFromRate} ETH
            </div>
          </div>
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Stream Controls</h2>
        <div className="flex gap-3">
          <button
            onClick={handleWithdraw}
            disabled={isPending}
            className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-medium transition-all"
          >
            {isPending ? "Withdrawing..." : "Withdraw Accrued"}
          </button>
          <button
            disabled={isPending}
            className="bg-red-600/50 hover:bg-red-600 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-medium transition-all"
          >
            Cancel Stream
          </button>
        </div>
        {withdrawStatus === "success" && <p className="mt-2 text-sm text-green-400">✓ Withdrawn successfully</p>}
        {withdrawStatus === "error" && <p className="mt-2 text-sm text-red-400">✗ Withdraw failed</p>}
      </div>
    </div>
  );
}

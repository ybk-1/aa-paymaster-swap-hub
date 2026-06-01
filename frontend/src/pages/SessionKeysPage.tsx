import { useState, useEffect } from "react";
import { useAccount, useSignTypedData } from "wagmi";
import { CONTRACT_ADDRESSES } from "../contracts.ts";

const EIP712_TYPES = {
  SessionKey: [
    { name: "sessionKey", type: "address" },
    { name: "validAfter", type: "uint48" },
    { name: "validUntil", type: "uint48" },
    { name: "targets", type: "address[]" },
    { name: "selectors", type: "bytes4[]" },
    { name: "maxValuePerOp", type: "uint256" },
  ],
} as const;

interface SessionKey {
  name: string;
  pubKey: string;
  validAfter: number;
  validUntil: number;
  targets: string[];
  selectors: string[];
  maxValue: bigint;
  revoked: boolean;
}

const MOCK_SESSION_KEYS: SessionKey[] = [
  { name: "Telegram Bot", pubKey: "0xAbc...Def1", validAfter: 1700000000, validUntil: 1731536000, targets: ["0xTokenContract"], selectors: ["0xa9059cbb"], maxValue: BigInt("1000000000000000000"), revoked: false },
  { name: "DCA Bot", pubKey: "0x123...4567", validAfter: 1700000000, validUntil: 1763072000, targets: ["0xSwapHub", "0xTokenContract"], selectors: ["0xexactInput", "0xapprove"], maxValue: BigInt("5000000000000000000"), revoked: false },
  { name: "Old DeFi Key", pubKey: "0xDef...9999", validAfter: 1600000000, validUntil: 1693520000, targets: ["0xOldDapp"], selectors: ["0x"], maxValue: BigInt("2000000000000000000"), revoked: true },
];

export default function SessionKeysPage() {
  const { address } = useAccount();
  const { signTypedDataAsync, isPending: signing } = useSignTypedData();

  const [keyName, setKeyName] = useState("");
  const [sessionKeyAddr, setSessionKeyAddr] = useState("");
  const [validAfter, setValidAfter] = useState("0");
  const [validUntil, setValidUntil] = useState("");
  const [targets, setTargets] = useState("");
  const [selectors, setSelectors] = useState("");
  const [maxValue, setMaxValue] = useState("");
  const [signedData, setSignedData] = useState<string | null>(null);
  const [signStatus, setSignStatus] = useState<string | null>(null);
  const [sessionKeys, setSessionKeys] = useState<SessionKey[]>(MOCK_SESSION_KEYS);

  useEffect(() => {
    if (!validUntil) {
      setValidUntil(Math.floor(Date.now() / 1000) + 365 * 86400 + "");
    }
  }, [validUntil]);

  const handleSign = async () => {
    if (!address || !sessionKeyAddr) return;
    setSignStatus("pending");
    try {
      const sig = await signTypedDataAsync({
        types: EIP712_TYPES,
        primaryType: "SessionKey",
        domain: {
          name: "SessionKeyManager",
          version: "1",
          chainId: 421614,
          verifyingContract: CONTRACT_ADDRESSES.sessionKeyManager,
        },
        message: {
          sessionKey: sessionKeyAddr as `0x${string}`,
          validAfter: Number(validAfter || "0"),
          validUntil: Number(validUntil || "0"),
          targets: targets.split(",").map((s) => s.trim()).filter(Boolean) as `0x${string}`[],
          selectors: selectors.split(",").map((s) => s.trim()).filter(Boolean) as `0x${string}`[],
          maxValuePerOp: BigInt(maxValue || "0"),
        },
      });
      setSignedData(sig);
      setSignStatus("success");
    } catch {
      setSignStatus("error");
    }
  };

  const handleRevoke = (idx: number) => {
    setSessionKeys((prev) => prev.map((k, i) => (i === idx ? { ...k, revoked: true } : k)));
  };

  const formatDate = (ts: number) => new Date(ts * 1000).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

  return (
    <div className="space-y-6">
      <div className="gradient-border p-6">
        <h1 className="text-2xl font-bold mb-2">Session Key Manager</h1>
        <p className="text-gray-400 text-sm">EIP-712 typed signature authorization for temporary, scoped wallet access.</p>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-3">What are Session Keys?</h2>
        <p className="text-gray-400 text-sm leading-relaxed">
          Session keys allow temporary, limited authorization for specific operations without exposing the owner key.
          They are time-bound, scoped to specific contracts and function selectors, have per-operation value limits, and can be revoked by the wallet owner at any time.
        </p>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Create Session Key</h2>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-400 block mb-1">Name</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-brand-500 outline-none" value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="e.g. Telegram Bot" />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Session Key Address</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={sessionKeyAddr} onChange={(e) => setSessionKeyAddr(e.target.value)} placeholder="0x..." />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-gray-400 block mb-1">Valid After (epoch)</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={validAfter} onChange={(e) => setValidAfter(e.target.value)} placeholder="0" />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Valid Until (epoch)</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Max Value (wei)</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={maxValue} onChange={(e) => setMaxValue(e.target.value)} placeholder="1000000000000000000" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-400 block mb-1">Targets (comma-separated)</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={targets} onChange={(e) => setTargets(e.target.value)} placeholder="0x..., 0x..." />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Selectors (comma-separated)</label>
              <input className="w-full bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono border border-gray-700 focus:border-brand-500 outline-none" value={selectors} onChange={(e) => setSelectors(e.target.value)} placeholder="0xa9059cbb, 0x095ea7b3" />
            </div>
          </div>
          <button onClick={handleSign} disabled={signing || !sessionKeyAddr} className="bg-brand-600 hover:bg-brand-500 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-medium transition-all">
            {signing ? "Signing..." : "Sign EIP-712"}
          </button>
          {signStatus === "pending" && <p className="text-sm text-yellow-400">Waiting for signature...</p>}
          {signStatus === "success" && signedData && (
            <div className="mt-3 p-3 bg-gray-800 rounded-lg">
              <p className="text-xs text-gray-400 mb-1">Signed Data:</p>
              <p className="text-xs font-mono text-green-400 break-all">{signedData}</p>
              <p className="text-xs text-gray-500 mt-2">Submit this signature via a UserOp to create the session key.</p>
            </div>
          )}
          {signStatus === "error" && <p className="text-sm text-red-400">Signature rejected.</p>}
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-4">Active Session Keys</h2>
        {sessionKeys.length === 0 ? (
          <p className="text-gray-500 text-sm">No session keys yet.</p>
        ) : (
          <div className="space-y-4">
            {sessionKeys.map((sk, idx) => (
              <div key={idx} className={`border rounded-lg p-4 ${sk.revoked ? "border-red-900/50 opacity-60" : "border-gray-700"}`}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-medium">{sk.name}</h3>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${sk.revoked ? "bg-red-900/50 text-red-400" : Date.now() / 1000 > sk.validUntil ? "bg-yellow-900/50 text-yellow-400" : "bg-green-900/50 text-green-400"}`}>
                    {sk.revoked ? "Revoked" : Date.now() / 1000 > sk.validUntil ? "Expired" : "Active"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div><span className="text-gray-500">Key: </span><span className="font-mono text-gray-300">{sk.pubKey}</span></div>
                  <div><span className="text-gray-500">Valid: </span><span className="text-gray-300">{formatDate(sk.validAfter)} → {formatDate(sk.validUntil)}</span></div>
                  <div><span className="text-gray-500">Targets: </span><span className="text-gray-300">{sk.targets.join(", ")}</span></div>
                  <div><span className="text-gray-500">Max/op: </span><span className="text-gray-300">{sk.maxValue.toString()} wei</span></div>
                </div>
                {!sk.revoked && <button onClick={() => handleRevoke(idx)} className="mt-3 text-xs text-red-400 hover:text-red-300 underline">Revoke</button>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-gray-900 rounded-xl p-6 card-hover">
        <h2 className="text-lg font-semibold mb-3">Session Key Validation Flow</h2>
        <p className="text-gray-400 text-sm mb-3">During a UserOp, the SmartWallet calls the SessionKeyManager to validate the session key signature against the operation parameters:</p>
        <div className="bg-gray-950 rounded-lg p-4 text-xs font-mono text-gray-300">
          <pre>{`function validateUserOp(PackedUserOperation calldata userOp)
    returns (uint256 validationData)
{
    address signer =
        userOp.signature.length == 65
            ? ECDSA.recover(…owner…)
            : ISessionKeyManager(sessionKeyManager)
                .validateSessionKey(userOp, signerFromSig);

    if (signer != owner) revert "Not authorized";
    return _packValidationData(false, validUntil, validAfter);
}`}</pre>
        </div>
      </div>
    </div>
  );
}

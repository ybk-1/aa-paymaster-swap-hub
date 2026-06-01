import { useAccount, useConnect, useDisconnect, useBalance } from "wagmi";
import { metaMask } from "wagmi/connectors";
import { formatEther } from "viem";
import type { Tab } from "../App.tsx";
import { CHAIN_ID } from "../contracts.ts";

interface NavbarProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
}

const tabs: { id: Tab; label: string }[] = [
  { id: "wallet", label: "Wallet" },
  { id: "session-keys", label: "Session Keys" },
  { id: "swap", label: "Swap" },
  { id: "limit-orders", label: "Limit Orders" },
  { id: "payments", label: "Payments" },
];

export default function Navbar({ activeTab, onTabChange }: NavbarProps) {
  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();
  const { data: balance } = useBalance({
    address,
    chainId: CHAIN_ID,
  });

  return (
    <header className="border-b border-gray-800 bg-gray-950/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center text-white font-bold text-xs">
            AA
          </div>
          <span className="font-semibold text-sm hidden sm:block">
            Paymaster Swap Hub
          </span>
        </div>

        {/* Nav Links */}
        <nav className="flex items-center gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? "bg-brand-600/20 text-brand-300 border border-brand-500/30"
                  : "text-gray-400 hover:text-gray-200 hover:bg-gray-800/50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Wallet */}
        <div>
          {isConnected && address ? (
            <div className="flex items-center gap-3">
              <span className="text-xs text-gray-400 hidden md:block">
                {balance ? `${parseFloat(formatEther(balance.value)).toFixed(4)} ETH` : "..."}
              </span>
              <span className="text-xs bg-gray-800 px-3 py-1.5 rounded-lg text-gray-300">
                {address.slice(0, 6)}...{address.slice(-4)}
              </span>
              <button
                onClick={() => disconnect()}
                className="text-xs text-gray-500 hover:text-red-400 transition-colors"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              onClick={() => connect({ connector: metaMask() })}
              className="bg-brand-600 hover:bg-brand-500 text-white text-sm px-4 py-1.5 rounded-lg transition-all font-medium"
            >
              Connect Wallet
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

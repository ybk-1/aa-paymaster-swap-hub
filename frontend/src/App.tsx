import { useState } from "react";
import Navbar from "./components/Navbar.tsx";
import WalletPage from "./pages/WalletPage.tsx";
import SessionKeysPage from "./pages/SessionKeysPage.tsx";
import SwapPage from "./pages/SwapPage.tsx";
import LimitOrderPage from "./pages/LimitOrderPage.tsx";
import PaymentsPage from "./pages/PaymentsPage.tsx";

export type Tab =
  | "wallet"
  | "session-keys"
  | "swap"
  | "limit-orders"
  | "payments";

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>("wallet");

  const renderPage = () => {
    switch (activeTab) {
      case "wallet":
        return <WalletPage />;
      case "session-keys":
        return <SessionKeysPage />;
      case "swap":
        return <SwapPage />;
      case "limit-orders":
        return <LimitOrderPage />;
      case "payments":
        return <PaymentsPage />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col">
      <Navbar activeTab={activeTab} onTabChange={setActiveTab} />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
        {renderPage()}
      </main>
      <footer className="border-t border-gray-800 py-6 mt-8">
        <div className="max-w-6xl mx-auto px-4 text-center text-gray-500 text-sm">
          <p className="mb-1">
            AA Paymaster Swap Hub — ERC-4337 Account Abstraction Demo
          </p>
          <p>
            <a
              href="https://github.com/your-username/aa-paymaster-swap-hub"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-400 hover:text-brand-300 underline"
            >
              GitHub
            </a>
            <span className="mx-2">|</span>
            <a
              href="https://sepolia.arbiscan.io"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-400 hover:text-brand-300 underline"
            >
              Arbiscan
            </a>
            <span className="mx-2">|</span>
            <span>Deployed on Arbitrum Sepolia</span>
          </p>
        </div>
      </footer>
    </div>
  );
}

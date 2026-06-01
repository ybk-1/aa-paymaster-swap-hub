import { useMemo } from "react";
import { getContract, type GetContractReturnType } from "viem";
import { useWalletClient } from "wagmi";
import { CONTRACT_ADDRESSES, CHAIN_ID } from "../contracts.ts";

import SmartWalletABI from "../abi/SmartWallet.json";
import SessionKeyManagerABI from "../abi/SessionKeyManager.json";
import SwapHubABI from "../abi/SwapHub.json";
import LimitOrderBookABI from "../abi/LimitOrderBook.json";
import PaymentSplitterABI from "../abi/PaymentSplitter.json";
import StreamingPaymentABI from "../abi/StreamingPayment.json";
import VerifyingPaymasterABI from "../abi/VerifyingPaymaster.json";
import TokenPaymasterABI from "../abi/TokenPaymaster.json";

export function useSmartWallet() {
  const { data: walletClient } = useWalletClient();
  return useMemo(() => {
    if (!walletClient) return null;
    return getContract({
      address: CONTRACT_ADDRESSES.smartWallet,
      abi: SmartWalletABI,
      client: walletClient,
    });
  }, [walletClient]);
}

export function useSessionKeyManager() {
  const { data: walletClient } = useWalletClient();
  return useMemo(() => {
    if (!walletClient) return null;
    return getContract({
      address: CONTRACT_ADDRESSES.sessionKeyManager,
      abi: SessionKeyManagerABI,
      client: walletClient,
    });
  }, [walletClient]);
}

export function useSwapHub() {
  const { data: walletClient } = useWalletClient();
  return useMemo(() => {
    if (!walletClient) return null;
    return getContract({
      address: CONTRACT_ADDRESSES.swapHub,
      abi: SwapHubABI,
      client: walletClient,
    });
  }, [walletClient]);
}

export function useLimitOrderBook() {
  const { data: walletClient } = useWalletClient();
  return useMemo(() => {
    if (!walletClient) return null;
    return getContract({
      address: CONTRACT_ADDRESSES.limitOrderBook,
      abi: LimitOrderBookABI,
      client: walletClient,
    });
  }, [walletClient]);
}

export function usePaymentSplitter() {
  const { data: walletClient } = useWalletClient();
  return useMemo(() => {
    if (!walletClient) return null;
    return getContract({
      address: CONTRACT_ADDRESSES.paymentSplitter,
      abi: PaymentSplitterABI,
      client: walletClient,
    });
  }, [walletClient]);
}

export function useStreamingPayment() {
  const { data: walletClient } = useWalletClient();
  return useMemo(() => {
    if (!walletClient) return null;
    return getContract({
      address: CONTRACT_ADDRESSES.streamingPayment,
      abi: StreamingPaymentABI,
      client: walletClient,
    });
  }, [walletClient]);
}

export function useVerifyingPaymaster() {
  const { data: walletClient } = useWalletClient();
  return useMemo(() => {
    if (!walletClient) return null;
    return getContract({
      address: CONTRACT_ADDRESSES.verifyingPaymaster,
      abi: VerifyingPaymasterABI,
      client: walletClient,
    });
  }, [walletClient]);
}

export function useTokenPaymaster() {
  const { data: walletClient } = useWalletClient();
  return useMemo(() => {
    if (!walletClient) return null;
    return getContract({
      address: CONTRACT_ADDRESSES.tokenPaymaster,
      abi: TokenPaymasterABI,
      client: walletClient,
    });
  }, [walletClient]);
}

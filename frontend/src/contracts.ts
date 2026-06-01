export const CONTRACT_ADDRESSES = {
  // Deploy these on Arbitrum Sepolia and fill in the addresses
  smartWallet: "0x5747Af5ef979e3846c5AC971cD02bbDfF6Bec141" as `0x${string}`,
  sessionKeyManager: "0x50630251908F02F1bE74d7d56F1388a7B6f9Eef4" as `0x${string}`,
  swapHub: "0xAEdF2Ec3C3aB99468DE58bd92C8B428be52653e6" as `0x${string}`,
  limitOrderBook: "0x037c6571B51448fF47a90e0df218562E14b20122" as `0x${string}`,
  paymentSplitter: "0x4E0f441D8251D58C3E3f292421ffB786B84F8e4f" as `0x${string}`,
  streamingPayment: "0xE6608a3517c1e92C30E89EFD24eCd63c09E33C80" as `0x${string}`,
  verifyingPaymaster: "0xBbd5ed1F9B9696222F8786ec946d6668fea4C496" as `0x${string}`,
  tokenPaymaster: "0x0947f6a9Cb4CD58ae47925a958Cd1ff2d91A06c4" as `0x${string}`,
} as const;

export interface ContractAddresses {
  smartWallet?: `0x${string}`;
  sessionKeyManager?: `0x${string}`;
  swapHub?: `0x${string}`;
  limitOrderBook?: `0x${string}`;
  paymentSplitter?: `0x${string}`;
  streamingPayment?: `0x${string}`;
  verifyingPaymaster?: `0x${string}`;
  tokenPaymaster?: `0x${string}`;
}

export const CHAIN_ID = 421614;

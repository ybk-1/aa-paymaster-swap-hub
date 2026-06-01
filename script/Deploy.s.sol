// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Script.sol";

import "../src/account/SmartWallet.sol";
import "../src/account/SessionKeyManager.sol";
import "../src/paymaster/VerifyingPaymaster.sol";
import "../src/paymaster/TokenPaymaster.sol";
import "../src/swap/SwapHub.sol";
import "../src/swap/LimitOrderBook.sol";
import "../src/payment/PaymentSplitter.sol";
import "../src/payment/StreamingPayment.sol";

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract GasToken is ERC20 {
    constructor() ERC20("Gas Token", "GAS") {
        _mint(msg.sender, 1_000_000 * 10 ** decimals());
    }
}

/// @title DeployScript
/// @notice Deploys all contracts to Arbitrum Sepolia
contract DeployScript is Script {
    function run() external {
        address deployer = msg.sender;

        // ERC-4337 EntryPoint (pre-deployed singleton)
        IEntryPoint entryPoint = IEntryPoint(0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789);

        vm.startBroadcast();

        // 0. Deploy test ERC-20 for TokenPaymaster
        GasToken gasToken = new GasToken();
        console.log("GasToken:", address(gasToken));

        // 1. SmartWallet
        SmartWallet walletImpl = new SmartWallet();
        console.log("SmartWallet:", address(walletImpl));

        // 2. SessionKeyManager
        SessionKeyManager sessionKeyManager = new SessionKeyManager(deployer);
        console.log("SessionKeyManager:", address(sessionKeyManager));

        // 3. SwapHub
        SwapHub swapHub = new SwapHub(deployer);
        console.log("SwapHub:", address(swapHub));

        // 4. LimitOrderBook
        LimitOrderBook limitOrderBook = new LimitOrderBook();
        console.log("LimitOrderBook:", address(limitOrderBook));

        // 5. VerifyingPaymaster
        VerifyingPaymaster verifyingPaymaster = new VerifyingPaymaster(entryPoint, deployer, deployer);
        console.log("VerifyingPaymaster:", address(verifyingPaymaster));

        // 6. TokenPaymaster
        TokenPaymaster tokenPaymaster = new TokenPaymaster(entryPoint, deployer, IERC20(address(gasToken)), 1e18);
        console.log("TokenPaymaster:", address(tokenPaymaster));

        // 7. PaymentSplitter
        PaymentSplitter paymentSplitter = new PaymentSplitter(deployer, PaymentSplitter.SplitMode.PROPORTIONAL);
        console.log("PaymentSplitter:", address(paymentSplitter));

        // 8. StreamingPayment
        StreamingPayment streamingPayment = new StreamingPayment();
        console.log("StreamingPayment:", address(streamingPayment));

        vm.stopBroadcast();

        console.log("");
        console.log("=== DEPLOYMENT COMPLETE ===");
        console.log("Network: Arbitrum Sepolia");
        console.log("Deployer:", deployer);
        console.log("");
        console.log("SmartWallet:", address(walletImpl));
        console.log("SessionKeyManager:", address(sessionKeyManager));
        console.log("SwapHub:", address(swapHub));
        console.log("LimitOrderBook:", address(limitOrderBook));
        console.log("VerifyingPaymaster:", address(verifyingPaymaster));
        console.log("TokenPaymaster:", address(tokenPaymaster));
        console.log("PaymentSplitter:", address(paymentSplitter));
        console.log("StreamingPayment:", address(streamingPayment));
        console.log("GasToken:", address(gasToken));
        console.log("EntryPoint:", address(entryPoint));
    }
}

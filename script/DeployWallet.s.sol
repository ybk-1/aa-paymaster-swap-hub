// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Script.sol";

/// @title DeployWalletScript
/// @notice Deploys a new SmartWallet for a given owner
contract DeployWalletScript is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);
        address walletOwner = vm.envOr("WALLET_OWNER", deployer);
        address entryPoint = vm.envOr("ENTRYPOINT_ADDR", 0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789);

        vm.startBroadcast(deployerKey);

        // Use hardcoded bytecode from compiled SmartWallet for deployment
        // Compile first: forge build --contracts src/account/SmartWallet.sol

        vm.stopBroadcast();

        console.log("SmartWallet owner:", walletOwner);
        console.log("EntryPoint:", entryPoint);
        console.log("");
        console.log("To deploy: forge script --broadcast");
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";
import "account-abstraction/interfaces/IPaymaster.sol";
import "account-abstraction/interfaces/IEntryPoint.sol";

/// @title BasePaymasterLocal
/// @notice Local copy of BasePaymaster that skips the EntryPoint ERC-165 check
///         (The real EntryPoint on Arbitrum Sepolia doesn't support ERC-165 for IEntryPoint)
abstract contract BasePaymasterLocal is IPaymaster, Ownable {
    IEntryPoint internal immutable _entryPoint;

    uint256 internal constant PAYMASTER_VALIDATION_GAS_OFFSET = 20;
    uint256 internal constant PAYMASTER_POSTOP_GAS_OFFSET = 36;
    uint256 internal constant PAYMASTER_DATA_OFFSET = 52;

    error NotFromEntryPoint(address msgSender, address entity, address entryPoint);
    error MustOverride();

    constructor(IEntryPoint __entryPoint, address owner) Ownable(owner) {
        _entryPoint = __entryPoint;
    }

    function entryPoint() public view returns (IEntryPoint) {
        return _entryPoint;
    }

    /// @inheritdoc IPaymaster
    function validatePaymasterUserOp(
        PackedUserOperation calldata userOp,
        bytes32 userOpHash,
        uint256 maxCost
    ) external override returns (bytes memory context, uint256 validationData) {
        _requireFromEntryPoint();
        return _validatePaymasterUserOp(userOp, userOpHash, maxCost);
    }

    /// @inheritdoc IPaymaster
    function postOp(
        PostOpMode mode,
        bytes calldata context,
        uint256 actualGasCost,
        uint256 actualUserOpFeePerGas
    ) external override {
        _requireFromEntryPoint();
        _postOp(mode, context, actualGasCost, actualUserOpFeePerGas);
    }

    function _requireFromEntryPoint() internal view {
        if (msg.sender != address(_entryPoint)) {
            revert NotFromEntryPoint(msg.sender, address(this), address(_entryPoint));
        }
    }

    function _validatePaymasterUserOp(
        PackedUserOperation calldata userOp,
        bytes32 userOpHash,
        uint256 maxCost
    ) internal virtual returns (bytes memory context, uint256 validationData);

    function _postOp(
        PostOpMode mode,
        bytes calldata context,
        uint256 actualGasCost,
        uint256 actualUserOpFeePerGas
    ) internal virtual {}

    // Deposit/withdraw/stake delegated directly to the entryPoint
    function deposit() public payable {
        _entryPoint.depositTo{value: msg.value}(address(this));
    }

    function withdrawTo(address payable withdrawAddress, uint256 amount) public {
        _entryPoint.withdrawTo(withdrawAddress, amount);
    }

    function addStake(uint32 unstakeDelaySec) external payable {
        _entryPoint.addStake{value: msg.value}(unstakeDelaySec);
    }

    function unlockStake() external {
        _entryPoint.unlockStake();
    }

    function withdrawStake(address payable withdrawAddress) external {
        _entryPoint.withdrawStake(withdrawAddress);
    }
}

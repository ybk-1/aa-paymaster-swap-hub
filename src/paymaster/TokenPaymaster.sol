// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "account-abstraction/interfaces/IPaymaster.sol";
import "account-abstraction/interfaces/PackedUserOperation.sol";
import "./BasePaymasterLocal.sol";
import "account-abstraction/core/Helpers.sol" as TPMHelpers;
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title TokenPaymaster
/// @notice Paymaster that accepts ERC-20 tokens as gas payment
/// @dev Users pay gas fees in ERC-20 tokens instead of ETH
contract TokenPaymaster is BasePaymasterLocal {
    using SafeERC20 for IERC20;

    /* ──────────────── State ──────────────── */
    /// @notice The ERC-20 token used for gas payment
    IERC20 public immutable gasToken;

    /// @notice Exchange rate: token amount per 1e18 wei of gas cost
    /// @dev Set by owner; e.g., 1e18 means 1:1 with ETH
    uint256 public tokenPrice;

    /// @notice Maximum gas cost the paymaster will cover per operation
    uint256 public maxGasCostPerOp;

    /* ──────────────── Events ──────────────── */
    event TokenPriceUpdated(uint256 oldPrice, uint256 newPrice);
    event MaxGasCostUpdated(uint256 oldMax, uint256 newMax);

    /* ──────────────── Constructor ──────────────── */
    constructor(IEntryPoint _entryPoint, address _owner, IERC20 _gasToken, uint256 _tokenPrice)
        BasePaymasterLocal(_entryPoint, _owner) {
        require(address(_gasToken) != address(0), "TP: token zero");
        gasToken = _gasToken;
        tokenPrice = _tokenPrice;
        maxGasCostPerOp = 0.1 ether; // default max gas cost
    }

    /* ──────────────── Admin ──────────────── */
    function setTokenPrice(uint256 _newPrice) external onlyOwner {
        emit TokenPriceUpdated(tokenPrice, _newPrice);
        tokenPrice = _newPrice;
    }

    function setMaxGasCostPerOp(uint256 _maxCost) external onlyOwner {
        emit MaxGasCostUpdated(maxGasCostPerOp, _maxCost);
        maxGasCostPerOp = _maxCost;
    }

    /* ──────────────── Paymaster ──────────────── */
    function _validatePaymasterUserOp(
        PackedUserOperation calldata userOp,
        bytes32 userOpHash,
        uint256 maxCost
    ) internal override returns (bytes memory context, uint256 validationData) {
        (userOpHash); // unused

        require(maxCost <= maxGasCostPerOp, "TP: max cost exceeded");

        // Calculate token amount based on current price
        uint256 tokenAmount = (maxCost * tokenPrice) / 1e18;
        require(tokenAmount > 0, "TP: zero token amount");

        // Verify the sender has enough token balance
        require(gasToken.balanceOf(userOp.sender) >= tokenAmount, "TP: insufficient token balance");

        // Return context needed for postOp
        context = abi.encode(userOp.sender, tokenAmount, maxCost);
        return (context, TPMHelpers._packValidationData(false, 0, 0));
    }

    function _postOp(
        PostOpMode mode,
        bytes calldata context,
        uint256 actualGasCost,
        uint256 actualUserOpFeePerGas
    ) internal override {
        (actualUserOpFeePerGas); // unused

        // Decode context
        (address sender, uint256 tokenAmount, uint256 maxCost) = abi.decode(context, (address, uint256, uint256));

        // Revert refund for failed ops by logging but still collecting gas
        // For simplicity, always collect the full pre-calculated amount
        uint256 actualCost = (mode == PostOpMode.opSucceeded) ? actualGasCost : maxCost;
        uint256 actualTokens = (actualCost * tokenPrice) / 1e18;
        if (actualTokens > tokenAmount) {
            actualTokens = tokenAmount; // cap at max approved
        }

        // Transfer ERC-20 tokens from sender to this paymaster
        if (actualTokens > 0) {
            gasToken.safeTransferFrom(sender, address(this), actualTokens);
        }
    }
}
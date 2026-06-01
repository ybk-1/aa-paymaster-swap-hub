// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title SwapHub
/// @notice DEX aggregation hub that integrates with Uniswap V3-style pools
/// @dev Supports exact input and exact output swaps through a router
contract SwapHub is Ownable {
    using SafeERC20 for IERC20;

    /* ──────────────── Types ──────────────── */
    struct SwapParams {
        address tokenIn;
        address tokenOut;
        uint256 amountIn;
        uint256 amountOutMin;
        address recipient;
        uint256 deadline;
        bytes poolSwapData; // Encoded swap path data for router
    }

    /* ──────────────── State ──────────────── */
    /// @notice The DEX router address (e.g., Uniswap V3 SwapRouter)
    address public router;

    /* ──────────────── Events ──────────────── */
    event RouterUpdated(address indexed oldRouter, address indexed newRouter);
    event Swapped(
        address indexed user,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut
    );

    /* ──────────────── Constructor ──────────────── */
    constructor(address _initialOwner) Ownable(_initialOwner) {}

    /* ──────────────── Admin ──────────────── */
    function setRouter(address _router) external onlyOwner {
        require(_router != address(0), "SH: router zero");
        emit RouterUpdated(router, _router);
        router = _router;
    }

    /* ──────────────── Swap ──────────────── */
    /// @notice Execute a swap via the DEX router
    /// @dev Caller must have approved this contract to spend tokenIn
    function executeSwap(SwapParams calldata params) external returns (uint256 amountOut) {
        require(block.timestamp <= params.deadline, "SH: expired");
        require(router != address(0), "SH: router not set");

        // Transfer tokens from user to this contract
        IERC20(params.tokenIn).safeTransferFrom(msg.sender, address(this), params.amountIn);

        // Approve router to spend tokens
        IERC20(params.tokenIn).safeIncreaseAllowance(router, params.amountIn);

        // Execute swap via router
        (bool success, bytes memory result) = router.call(params.poolSwapData);
        require(success, "SH: swap failed");

        // Decode amount out
        amountOut = abi.decode(result, (uint256));
        require(amountOut >= params.amountOutMin, "SH: insufficient output");

        // Send output tokens to recipient
        if (params.recipient != address(this)) {
            IERC20(params.tokenOut).safeTransfer(params.recipient, amountOut);
        }

        emit Swapped(msg.sender, params.tokenIn, params.tokenOut, params.amountIn, amountOut);
    }

    /// @notice Execute a swap as part of a UserOp batch
    /// @dev Called by SmartWallet.execute() - sender is the wallet, recipient may differ
    function executeSwapFromWallet(SwapParams calldata params) external returns (uint256 amountOut) {
        require(block.timestamp <= params.deadline, "SH: expired");
        require(router != address(0), "SH: router not set");

        // Tokens are already in this contract (sent during batch execution)
        // Approve router and swap
        IERC20(params.tokenIn).safeIncreaseAllowance(router, params.amountIn);

        (bool success, bytes memory result) = router.call(params.poolSwapData);
        require(success, "SH: swap failed");

        amountOut = abi.decode(result, (uint256));
        require(amountOut >= params.amountOutMin, "SH: insufficient output");

        if (params.recipient != address(this)) {
            IERC20(params.tokenOut).safeTransfer(params.recipient, amountOut);
        }

        emit Swapped(msg.sender, params.tokenIn, params.tokenOut, params.amountIn, amountOut);
    }

    /// @notice Withdraw accidentally sent tokens
    function withdrawToken(address token, uint256 amount) external onlyOwner {
        IERC20(token).safeTransfer(owner(), amount);
    }
}

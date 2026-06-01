// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

/// @title LimitOrderBook
/// @notice On-chain limit order book for ERC-20 token pairs
/// @dev Orders are submitted off-chain via EIP-712 signatures and matched on-chain
contract LimitOrderBook is EIP712 {
    using SafeERC20 for IERC20;
    using ECDSA for bytes32;

    /* ──────────────── Types ──────────────── */
    enum OrderSide { SELL, BUY }
    enum OrderStatus { PENDING, FILLED, CANCELLED, EXPIRED }

    struct Order {
        address maker;
        address tokenIn;
        address tokenOut;
        uint256 amountIn;
        uint256 amountOut;
        uint256 deadline;
        OrderSide side;
        OrderStatus status;
    }

    struct OrderInput {
        address tokenIn;
        address tokenOut;
        uint256 amountIn;
        uint256 amountOut;
        uint256 deadline;
        OrderSide side;
    }

    /* ──────────────── Constants ──────────────── */
    bytes32 public constant ORDER_TYPEHASH = keccak256(
        "OrderInput(address tokenIn,address tokenOut,uint256 amountIn,uint256 amountOut,uint256 deadline,uint8 side)"
    );

    /* ──────────────── State ──────────────── */
    /// @notice Counter for order IDs
    uint256 public orderCounter;

    /// @notice Order ID => Order
    mapping(uint256 => Order) public orders;

    /* ──────────────── Events ──────────────── */
    event OrderCreated(uint256 indexed orderId, address indexed maker, address tokenIn, address tokenOut,
        uint256 amountIn, uint256 amountOut, uint256 deadline, OrderSide side);
    event OrderFilled(uint256 indexed orderId, address indexed taker, uint256 amountIn, uint256 amountOut);
    event OrderCancelled(uint256 indexed orderId);

    /* ──────────────── Constructor ──────────────── */
    constructor() EIP712("LimitOrderBook", "1") {}

    /* ──────────────── Create Order ──────────────── */
    /// @notice Create a new limit order with maker's signature
    function createOrder(OrderInput calldata input, bytes calldata signature) external returns (uint256 orderId) {
        // Verify maker's signature
        bytes32 structHash = _hashTypedDataV4(
            keccak256(abi.encode(
                ORDER_TYPEHASH,
                input.tokenIn,
                input.tokenOut,
                input.amountIn,
                input.amountOut,
                input.deadline,
                input.side
            ))
        );
        address maker = ECDSA.recover(structHash, signature);
        require(maker != address(0), "LOB: invalid sig");

        require(input.amountIn > 0 && input.amountOut > 0, "LOB: zero amounts");
        require(input.deadline > block.timestamp, "LOB: expired");

        orderId = ++orderCounter;
        orders[orderId] = Order({
            maker: maker,
            tokenIn: input.tokenIn,
            tokenOut: input.tokenOut,
            amountIn: input.amountIn,
            amountOut: input.amountOut,
            deadline: input.deadline,
            side: input.side,
            status: OrderStatus.PENDING
        });

        // Transfer tokens from maker
        IERC20(input.tokenIn).safeTransferFrom(maker, address(this), input.amountIn);

        emit OrderCreated(orderId, maker, input.tokenIn, input.tokenOut,
            input.amountIn, input.amountOut, input.deadline, input.side);
    }

    /* ──────────────── Fill Order ──────────────── */
    /// @notice Fill a pending order
    function fillOrder(uint256 orderId, uint256 fillAmount) external {
        Order storage order = orders[orderId];
        require(order.status == OrderStatus.PENDING, "LOB: not pending");
        require(block.timestamp <= order.deadline, "LOB: expired");

        // Calculate output amount
        uint256 outputAmount = (fillAmount * order.amountOut) / order.amountIn;
        require(outputAmount > 0, "LOB: zero output");

        // Transfer taker's tokens to maker
        if (order.side == OrderSide.SELL) {
            // Maker sells tokenIn, taker pays tokenOut
            IERC20(order.tokenOut).safeTransferFrom(msg.sender, order.maker, outputAmount);
        } else {
            // Maker buys tokenIn, taker sends tokenIn
            IERC20(order.tokenIn).safeTransferFrom(msg.sender, order.maker, fillAmount);
        }

        // If fully filled, mark as FILLED
        if (fillAmount >= order.amountIn) {
            // Send remaining tokens to taker (slippage)
            if (order.side == OrderSide.SELL) {
                IERC20(order.tokenIn).safeTransfer(msg.sender, fillAmount);
            } else {
                IERC20(order.tokenOut).safeTransfer(msg.sender, outputAmount);
            }
            order.status = OrderStatus.FILLED;
        } else {
            // Partial fill: send maker's remaining tokens
            uint256 remaining = order.amountIn - fillAmount;
            if (order.side == OrderSide.SELL) {
                IERC20(order.tokenIn).safeTransfer(order.maker, remaining);
            }
        }

        emit OrderFilled(orderId, msg.sender, fillAmount, outputAmount);
    }

    /* ──────────────── Cancel Order ──────────────── */
    /// @notice Cancel a pending order
    function cancelOrder(uint256 orderId) external {
        Order storage order = orders[orderId];
        require(msg.sender == order.maker, "LOB: not maker");
        require(order.status == OrderStatus.PENDING, "LOB: not pending");

        order.status = OrderStatus.CANCELLED;

        // Return tokens to maker
        IERC20(order.tokenIn).safeTransfer(order.maker, order.amountIn);

        emit OrderCancelled(orderId);
    }

    /* ──────────────── Views ──────────────── */
    function getOrder(uint256 orderId) external view returns (Order memory) {
        return orders[orderId];
    }

    function isOrderActive(uint256 orderId) external view returns (bool) {
        Order storage order = orders[orderId];
        return order.status == OrderStatus.PENDING && block.timestamp <= order.deadline;
    }
}

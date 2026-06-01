// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title StreamingPayment
/// @notice Simplified streaming payment protocol (inspired by Superfluid)
/// @dev Tokens are streamed continuously at a per-second rate; recipients withdraw accrued amount
contract StreamingPayment is ReentrancyGuard {
    using SafeERC20 for IERC20;

    /* ──────────────── Types ──────────────── */
    struct Stream {
        address sender;
        address recipient;
        address token;
        /// @notice Rate per second (in wei of the token)
        uint256 ratePerSecond;
        /// @notice Total amount deposited by sender
        uint256 deposit;
        /// @notice Amount already withdrawn by recipient
        uint256 withdrawn;
        /// @notice Timestamp when the stream started
        uint256 startedAt;
        /// @notice Timestamp when the stream was last updated (for accrual calculation)
        uint256 lastUpdatedAt;
        /// @notice Whether the stream is active
        bool active;
    }

    /* ──────────────── State ──────────────── */
    /// @notice Stream ID counter
    uint256 public streamCounter;

    /// @notice Stream ID => Stream
    mapping(uint256 => Stream) public streams;

    /* ──────────────── Events ──────────────── */
    event StreamCreated(uint256 indexed streamId, address indexed sender, address indexed recipient,
        address token, uint256 ratePerSecond, uint256 deposit);
    event StreamWithdrawn(uint256 indexed streamId, address indexed recipient, uint256 amount);
    event StreamCancelled(uint256 indexed streamId, address indexed sender, uint256 refundAmount);

    /* ──────────────── Create Stream ──────────────── */
    /// @notice Create a new payment stream
    /// @param _recipient Address receiving the streamed tokens
    /// @param _token Token address for streaming
    /// @param _ratePerSecond Tokens per second
    /// @param _deposit Total tokens to deposit upfront
    function createStream(address _recipient, address _token, uint256 _ratePerSecond, uint256 _deposit)
        external returns (uint256 streamId)
    {
        require(_recipient != address(0), "SP: recipient zero");
        require(_token != address(0), "SP: token zero");
        require(_ratePerSecond > 0, "SP: rate zero");
        require(_deposit >= _ratePerSecond, "SP: deposit too low");

        streamId = ++streamCounter;
        streams[streamId] = Stream({
            sender: msg.sender,
            recipient: _recipient,
            token: _token,
            ratePerSecond: _ratePerSecond,
            deposit: _deposit,
            withdrawn: 0,
            startedAt: block.timestamp,
            lastUpdatedAt: block.timestamp,
            active: true
        });

        IERC20(_token).safeTransferFrom(msg.sender, address(this), _deposit);

        emit StreamCreated(streamId, msg.sender, _recipient, _token, _ratePerSecond, _deposit);
    }

    /* ──────────────── Withdraw ──────────────── */
    /// @notice Withdraw accrued tokens from a stream
    function withdraw(uint256 streamId) external nonReentrant {
        Stream storage stream = streams[streamId];
        require(msg.sender == stream.recipient, "SP: not recipient");
        require(stream.active, "SP: not active");

        uint256 accrued = _calculateAccrued(stream);
        require(accrued > 0, "SP: nothing accrued");

        // Update state
        stream.withdrawn += accrued;
        stream.lastUpdatedAt = block.timestamp;

        // Check if deposit is exhausted
        if (stream.withdrawn >= stream.deposit) {
            stream.active = false;
        }

        IERC20(stream.token).safeTransfer(stream.recipient, accrued);

        emit StreamWithdrawn(streamId, stream.recipient, accrued);
    }

    /* ──────────────── Cancel ──────────────── */
    /// @notice Cancel a stream and refund remaining balance to sender
    function cancelStream(uint256 streamId) external nonReentrant {
        Stream storage stream = streams[streamId];
        require(msg.sender == stream.sender, "SP: not sender");
        require(stream.active, "SP: not active");

        stream.active = false;

        // Calculate what was accrued but not yet withdrawn
        uint256 accrued = _calculateAccrued(stream);
        stream.withdrawn += accrued;

        // Refund remaining deposit to sender
        uint256 used = stream.withdrawn;
        uint256 remaining = stream.deposit > used ? stream.deposit - used : 0;

        if (accrued > 0) {
            IERC20(stream.token).safeTransfer(stream.recipient, accrued);
        }
        if (remaining > 0) {
            IERC20(stream.token).safeTransfer(stream.sender, remaining);
        }

        emit StreamCancelled(streamId, stream.sender, remaining);
    }

    /* ──────────────── Internal ──────────────── */
    /// @notice Calculate accrued tokens since last update
    function _calculateAccrued(Stream storage stream) private view returns (uint256) {
        uint256 timeElapsed = block.timestamp - stream.lastUpdatedAt;
        uint256 accrued = timeElapsed * stream.ratePerSecond;

        // Cap at remaining deposit
        uint256 remaining = stream.deposit > stream.withdrawn ? stream.deposit - stream.withdrawn : 0;
        if (accrued > remaining) {
            accrued = remaining;
        }

        return accrued;
    }

    /* ──────────────── Views ──────────────── */
    /// @notice Get the currently accrued (withdrawable) amount for a stream
    function getAccruedAmount(uint256 streamId) external view returns (uint256) {
        Stream storage stream = streams[streamId];
        if (!stream.active) return 0;
        return _calculateAccrued(stream);
    }

    /// @notice Get remaining deposit in a stream
    function getRemainingDeposit(uint256 streamId) external view returns (uint256) {
        Stream storage stream = streams[streamId];
        uint256 used = stream.withdrawn + _calculateAccrued(stream);
        return stream.deposit > used ? stream.deposit - used : 0;
    }
}

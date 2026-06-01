// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title PaymentSplitter
/// @notice Splits ETH or ERC-20 payments among multiple recipients
/// @dev Supports both proportional and fixed-amount splits, pull-based claiming
contract PaymentSplitter is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    /* ──────────────── Types ──────────────── */
    struct Recipient {
        address addr;
        uint256 shares; // In basis points (e.g., 5000 = 50%) for proportional mode
    }

    enum SplitMode { PROPORTIONAL, FIXED }

    /* ──────────────── State ──────────────── */
    /// @notice List of recipients
    Recipient[] public recipients;

    /// @notice Split mode
    SplitMode public splitMode;

    /// @notice Total shares (sum of all recipient shares)
    uint256 public totalShares;

    /// @notice Total received for each token (address(0) = ETH)
    mapping(address => uint256) public totalReceived;

    /// @notice Released amounts per recipient per token (address(0) = ETH)
    mapping(address => mapping(address => uint256)) public released;

    /* ──────────────── Events ──────────────── */
    event RecipientAdded(address indexed recipient, uint256 shares);
    event PaymentReleased(address indexed token, address indexed to, uint256 amount);
    event SplitModeSet(SplitMode mode);

    /* ──────────────── Constructor ──────────────── */
    constructor(address _owner, SplitMode _mode) Ownable(_owner) {
        splitMode = _mode;
        emit SplitModeSet(_mode);
    }

    /* ──────────────── Admin ──────────────── */
    function addRecipient(address _addr, uint256 _shares) external onlyOwner {
        require(_addr != address(0), "PS: addr zero");
        require(_shares > 0, "PS: shares zero");
        recipients.push(Recipient(_addr, _shares));
        totalShares += _shares;
        emit RecipientAdded(_addr, _shares);
    }

    function setSplitMode(SplitMode _mode) external onlyOwner {
        splitMode = _mode;
        emit SplitModeSet(_mode);
    }

    /* ───────────────── Pay ──────────────── */
    /// @notice Pay ETH to recipients (pull-based: recipients claim)
    /// @dev Sender must send ETH along with this call
    function payETH() external payable {
        require(msg.value > 0, "PS: zero value");
        totalReceived[address(0)] += msg.value;
    }

    function payToken(address token, uint256 amount) external {
        require(amount > 0, "PS: zero amount");
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        totalReceived[token] += amount;
    }

    /* ──────────────── Claim ──────────────── */
    /// @notice Release payment for a specific recipient
    function release(address token, address payable recipient) external nonReentrant {
        uint256 amount = _calculateReleasable(token, recipient);
        require(amount > 0, "PS: nothing to release");

        released[token][recipient] += amount;

        if (token == address(0)) {
            (bool success,) = recipient.call{value: amount}("");
            require(success, "PS: ETH transfer failed");
        } else {
            IERC20(token).safeTransfer(recipient, amount);
        }

        emit PaymentReleased(token, recipient, amount);
    }

    /* ──────────────── Views ──────────────── */
    /// @notice Calculate how much a recipient can release for a given token
    function _calculateReleasable(address token, address recipient) private view returns (uint256) {
        uint256 recipientIndex;
        bool found;
        for (uint256 i = 0; i < recipients.length; i++) {
            if (recipients[i].addr == recipient) {
                recipientIndex = i;
                found = true;
                break;
            }
        }
        require(found, "PS: recipient not found");

        uint256 received = totalReceived[token];

        uint256 alreadyReleased = released[token][recipient];

        if (splitMode == SplitMode.PROPORTIONAL) {
            uint256 expected = (received * recipients[recipientIndex].shares) / totalShares;
            if (expected <= alreadyReleased) return 0;
            return expected - alreadyReleased;
        } else {
            // FIXED mode: each recipient gets their fixed share amount
            // Only release if the contract has enough balance
            uint256 fixedAmount = recipients[recipientIndex].shares;
            if (alreadyReleased >= fixedAmount) return 0;
            uint256 available = fixedAmount - alreadyReleased;
            if (available > received) return received;
            return available;
        }
    }

    function getReleasable(address token, address recipient) external view returns (uint256) {
        return _calculateReleasable(token, recipient);
    }

    function getRecipientCount() external view returns (uint256) {
        return recipients.length;
    }

    /// @notice Receive ETH
    receive() external payable {}
}

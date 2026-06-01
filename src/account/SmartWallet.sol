// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "account-abstraction/interfaces/IAccount.sol";
import "account-abstraction/interfaces/PackedUserOperation.sol";
import "account-abstraction/core/Helpers.sol" as Helpers;
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "../interfaces/ISessionKeyManager.sol";

/// @title SmartWallet - ERC-4337 compliant smart contract wallet
/// @notice Supports both EOA owner and Session Key authorization
/// @dev UUPS upgradeable, uses EIP-1967 proxy pattern
contract SmartWallet is IAccount, Initializable, UUPSUpgradeable, OwnableUpgradeable {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    /* ──────────────── Events ──────────────── */
    event WalletInitialized(address indexed owner);
    event SessionKeyManagerUpdated(address indexed manager);
    event EntryPointUpdated(address indexed entryPoint);

    /* ──────────────── State ──────────────── */
    address public entryPoint;
    address public sessionKeyManager;

    uint256[48] private __gap;

    /* ──────────────── Modifiers ──────────────── */
    modifier onlyEntryPoint() {
        require(msg.sender == entryPoint, "SW: only entrypoint");
        _;
    }

    /* ──────────────── Initializer ──────────────── */
    function initialize(address _owner, address _entryPoint) external initializer {
        require(_owner != address(0), "SW: owner zero");
        require(_entryPoint != address(0), "SW: entrypoint zero");
        __Ownable_init(_owner);
        entryPoint = _entryPoint;
        emit WalletInitialized(_owner);
    }

    /* ──────────────── IAccount ──────────────── */
    function validateUserOp(
        PackedUserOperation calldata userOp,
        bytes32 userOpHash,
        uint256 missingAccountFunds
    ) external onlyEntryPoint returns (uint256 validationData) {
        address signer = MessageHashUtils.toEthSignedMessageHash(userOpHash).recover(userOp.signature);

        if (signer == owner()) {
            _payPrefund(missingAccountFunds);
            return Helpers._packValidationData(false, 0, 0);
        }

        if (sessionKeyManager != address(0)) {
            ISessionKeyManager skm = ISessionKeyManager(sessionKeyManager);
            (bool valid, uint48 validUntil, uint48 validAfter) = skm.validateSessionKey(userOp, signer);
            if (valid) {
                _payPrefund(missingAccountFunds);
                return Helpers._packValidationData(false, validUntil, validAfter);
            }
        }

        return Helpers._packValidationData(true, 0, 0);
    }

    /* ──────────────── Session Key Management ──────────────── */
    function setSessionKeyManager(address _manager) external onlyOwner {
        sessionKeyManager = _manager;
        emit SessionKeyManagerUpdated(_manager);
    }

    function setEntryPoint(address _entryPoint) external onlyOwner {
        require(_entryPoint != address(0), "SW: zero entrypoint");
        entryPoint = _entryPoint;
        emit EntryPointUpdated(_entryPoint);
    }

    /* ──────────────── Execute ──────────────── */
    function execute(address dest, uint256 value, bytes calldata func) external onlyEntryPoint {
        _call(dest, value, func);
    }

    function executeBatch(address[] calldata dests, uint256[] calldata values, bytes[] calldata funcs)
        external onlyEntryPoint
    {
        require(dests.length == values.length && values.length == funcs.length, "SW: length mismatch");
        for (uint256 i = 0; i < dests.length; i++) {
            _call(dests[i], values[i], funcs[i]);
        }
    }

    /* ──────────────── Internal ──────────────── */
    function _call(address target, uint256 value, bytes calldata data) private {
        (bool success, bytes memory result) = target.call{value: value}(data);
        if (!success) {
            assembly {
                revert(add(result, 32), mload(result))
            }
        }
    }

    function _payPrefund(uint256 missingAccountFunds) private {
        if (missingAccountFunds > 0) {
            (bool success,) = payable(msg.sender).call{value: missingAccountFunds}("");
            assert(success);
        }
    }

    /* ──────────────── UUPS ──────────────── */
    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}

    receive() external payable {}
}
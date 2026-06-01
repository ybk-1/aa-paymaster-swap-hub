// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "account-abstraction/interfaces/PackedUserOperation.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "../interfaces/ISessionKeyManager.sol";

/// @title SessionKeyManager
/// @notice Manages session keys for SmartWallet with scoped permissions
/// @dev Session keys grant limited, time-bound authorization to SmartWallet operations
contract SessionKeyManager is ISessionKeyManager, EIP712 {
    using ECDSA for bytes32;

    struct SessionKeyPermissions {
        uint248 allowedTargetsBitmap;
        bytes32 allowedSelectors;
        uint192 maxValuePerOp;
    }

    struct SessionKey {
        uint48 validAfter;
        uint48 validUntil;
        bool revoked;
        SessionKeyPermissions permissions;
    }

    struct SessionKeyApproval {
        address sessionKey;
        uint48 validAfter;
        uint48 validUntil;
        address[] allowedTargets;
        bytes4[] allowedSelectors;
        uint192 maxValuePerOp;
    }

    bytes32 public constant SESSION_KEY_APPROVAL_TYPEHASH = keccak256(
        "SessionKeyApproval(address sessionKey,uint48 validAfter,uint48 validUntil,address[] allowedTargets,bytes4[] allowedSelectors,uint192 maxValuePerOp)"
    );

    uint256 public constant MAX_TARGETS = 8;

    mapping(address => SessionKey) public sessionKeys;
    address public walletOwner;

    event SessionKeyCreated(
        address indexed sessionKey,
        uint48 validAfter,
        uint48 validUntil,
        address[] allowedTargets,
        bytes4[] allowedSelectors,
        uint192 maxValuePerOp
    );
    event SessionKeyRevoked(address indexed sessionKey);

    constructor(address _owner) EIP712("SessionKeyManager", "1") {
        require(_owner != address(0), "SKM: owner zero");
        walletOwner = _owner;
    }

    function createSessionKey(SessionKeyApproval calldata _approval, bytes calldata _signature) external {
        require(msg.sender == _approval.sessionKey, "SKM: caller not session key");

        bytes32 structHash = _hashTypedDataV4(
            keccak256(abi.encode(
                SESSION_KEY_APPROVAL_TYPEHASH,
                _approval.sessionKey,
                _approval.validAfter,
                _approval.validUntil,
                keccak256(abi.encodePacked(_approval.allowedTargets)),
                keccak256(abi.encodePacked(_approval.allowedSelectors)),
                _approval.maxValuePerOp
            ))
        );
        address signer = ECDSA.recover(structHash, _signature);
        require(signer == walletOwner, "SKM: invalid owner sig");

        require(_approval.allowedTargets.length <= MAX_TARGETS, "SKM: too many targets");
        require(
            _approval.validUntil == 0 || _approval.validUntil > block.timestamp,
            "SKM: already expired"
        );

        uint248 bitmap = 0;
        for (uint256 i = 0; i < _approval.allowedTargets.length; i++) {
            if (_approval.allowedTargets[i] != address(0)) {
                bitmap |= uint248(1 << i);
            }
        }

        bytes32 selectorsPacked;
        for (uint256 i = 0; i < _approval.allowedSelectors.length && i < 8; i++) {
            selectorsPacked |= bytes32(bytes4(_approval.allowedSelectors[i])) >> (i * 32);
        }

        SessionKeyPermissions memory perms = SessionKeyPermissions({
            allowedTargetsBitmap: bitmap,
            allowedSelectors: selectorsPacked,
            maxValuePerOp: _approval.maxValuePerOp
        });

        sessionKeys[_approval.sessionKey] = SessionKey({
            validAfter: _approval.validAfter,
            validUntil: _approval.validUntil,
            revoked: false,
            permissions: perms
        });

        emit SessionKeyCreated(
            _approval.sessionKey,
            _approval.validAfter,
            _approval.validUntil,
            _approval.allowedTargets,
            _approval.allowedSelectors,
            _approval.maxValuePerOp
        );
    }

    function revokeSessionKey(address _sessionKey) external {
        require(msg.sender == walletOwner, "SKM: only owner");
        require(!sessionKeys[_sessionKey].revoked, "SKM: already revoked");
        sessionKeys[_sessionKey].revoked = true;
        emit SessionKeyRevoked(_sessionKey);
    }

    function validateSessionKey(
        PackedUserOperation calldata userOp,
        address signer
    ) external view returns (bool valid, uint48 validUntil, uint48 validAfter) {
        SessionKey storage sk = sessionKeys[signer];

        if (sk.revoked) return (false, 0, 0);
        if (sk.validUntil == 0 && sk.validAfter == 0 && sk.permissions.allowedTargetsBitmap == 0) {
            return (false, 0, 0);
        }

        if (sk.validAfter > block.timestamp) return (false, 0, 0);
        if (sk.validUntil != 0 && sk.validUntil < block.timestamp) return (false, 0, 0);

        if (!_validateCallTargets(userOp, sk.permissions)) {
            return (false, 0, 0);
        }

        if (!_validateValueLimits(userOp, sk.permissions)) {
            return (false, 0, 0);
        }

        return (true, sk.validUntil, sk.validAfter);
    }

    function _validateCallTargets(
        PackedUserOperation calldata userOp,
        SessionKeyPermissions memory perms
    ) private pure returns (bool) {
        if (userOp.callData.length < 4) return false;

        bytes4 selector = bytes4(userOp.callData[:4]);
        uint256 allowedCount;

        bytes4[8] memory allowedSelectors;
        for (uint256 i = 0; i < 8; i++) {
            allowedSelectors[i] = bytes4(perms.allowedSelectors << (i * 32));
            if (allowedSelectors[i] != bytes4(0)) {
                allowedCount++;
            }
        }

        if (allowedCount > 0) {
            bool selectorMatch;
            for (uint256 i = 0; i < allowedCount; i++) {
                if (selector == allowedSelectors[i]) {
                    selectorMatch = true;
                    break;
                }
            }
            if (!selectorMatch) return false;
        }

        return true;
    }

    function _validateValueLimits(
        PackedUserOperation calldata userOp,
        SessionKeyPermissions memory perms
    ) private pure returns (bool) {
        if (perms.maxValuePerOp == 0) return true;

        // Extract value from execute(address,uint256,bytes) or executeBatch(address[],uint256[],bytes[])
        bytes4 selector = bytes4(userOp.callData[:4]);

        if (selector == bytes4(keccak256("execute(address,uint256,bytes)"))) {
            (, uint256 value,) = abi.decode(userOp.callData[4:], (address, uint256, bytes));
            if (value > perms.maxValuePerOp) return false;
        } else if (selector == bytes4(keccak256("executeBatch(address[],uint256[],bytes[])"))) {
            (, uint256[] memory values,) = abi.decode(userOp.callData[4:], (address[], uint256[], bytes[]));
            for (uint256 i = 0; i < values.length; i++) {
                if (values[i] > perms.maxValuePerOp) return false;
            }
        }

        return true;
    }

    function isSessionKeyActive(address _key) external view returns (bool) {
        SessionKey storage sk = sessionKeys[_key];
        return !sk.revoked
            && (sk.validAfter == 0 || sk.validAfter <= block.timestamp)
            && (sk.validUntil == 0 || sk.validUntil > block.timestamp)
            && (sk.validAfter != 0 || sk.validUntil != 0 || sk.permissions.allowedTargetsBitmap != 0);
    }
}
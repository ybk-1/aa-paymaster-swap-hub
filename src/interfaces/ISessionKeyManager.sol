// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "account-abstraction/interfaces/PackedUserOperation.sol";

/// @title ISessionKeyManager
/// @notice Interface for session key validation
interface ISessionKeyManager {
    /// @notice Validate a session key signature for a given user operation
    /// @param userOp The user operation being validated
    /// @param signer The recovered signer from the userOp signature
    /// @return valid True if the session key is valid for this operation
    /// @return validUntil EPOCH timestamp when the session key expires (0 = never)
    /// @return validAfter EPOCH timestamp when the session key becomes valid
    function validateSessionKey(
        PackedUserOperation calldata userOp,
        address signer
    ) external view returns (bool valid, uint48 validUntil, uint48 validAfter);
}
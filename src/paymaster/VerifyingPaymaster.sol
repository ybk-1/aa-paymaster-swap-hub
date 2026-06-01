// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "account-abstraction/interfaces/IPaymaster.sol";
import "account-abstraction/interfaces/PackedUserOperation.sol";
import "./BasePaymasterLocal.sol";
import "account-abstraction/core/Helpers.sol" as VPMHelpers;
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

/// @title VerifyingPaymaster
/// @notice Paymaster that sponsors gas for UserOps with an EIP-712 signed approval
/// @dev Requires a signature from a designated signing key to approve gas sponsorship
contract VerifyingPaymaster is BasePaymasterLocal, EIP712 {
    using ECDSA for bytes32;

    /* ──────────────── Types ──────────────── */
    struct PaymasterApproval {
        address sender;
        address target;
        bytes4 selector;
        uint256 validUntil;
        uint256 validAfter;
        uint256 maxGasPrice;
        uint256 maxCost;
    }

    /* ──────────────── Constants ──────────────── */
    bytes32 public constant PAYMASTER_APPROVAL_TYPEHASH = keccak256(
        "PaymasterApproval(address sender,address target,bytes4 selector,uint256 validUntil,uint256 validAfter,uint256 maxGasPrice,uint256 maxCost)"
    );

    /* ──────────────── State ──────────────── */
    /// @notice Address authorized to sign paymaster approvals
    address public signingKey;

    /* ──────────────── Events ──────────────── */
    event SigningKeyUpdated(address indexed oldKey, address indexed newKey);

    /* ──────────────── Constructor ──────────────── */
    constructor(IEntryPoint _entryPoint, address _owner, address _signingKey)
        BasePaymasterLocal(_entryPoint, _owner)
        EIP712("VerifyingPaymaster", "1") {
        require(_signingKey != address(0), "VP: signing key zero");
        signingKey = _signingKey;
    }

    /* ──────────────── Admin ──────────────── */
    function setSigningKey(address _newKey) external onlyOwner {
        require(_newKey != address(0), "VP: new key zero");
        emit SigningKeyUpdated(signingKey, _newKey);
        signingKey = _newKey;
    }

    /* ──────────────── Paymaster ──────────────── */
    function _validatePaymasterUserOp(
        PackedUserOperation calldata userOp,
        bytes32 userOpHash,
        uint256 maxCost
    ) internal override returns (bytes memory context, uint256 validationData) {
        // Decode paymaster data: signingKey signature
        (bytes memory approvalSignature) = abi.decode(userOp.paymasterAndData[PAYMASTER_DATA_OFFSET:], (bytes));

        // Build the approval struct from the userOp
        address target;
        bytes4 selector;
        if (userOp.callData.length >= 4) {
            selector = bytes4(userOp.callData[:4]);
            if (selector == bytes4(keccak256("execute(address,uint256,bytes)"))) {
                (target,,) = abi.decode(userOp.callData[4:], (address, uint256, bytes));
            }
        }

        PaymasterApproval memory approval = PaymasterApproval({
            sender: userOp.sender,
            target: target,
            selector: selector,
            validUntil: 0,
            validAfter: 0,
            maxGasPrice: uint256(bytes32(userOp.gasFees >> 128)),
            maxCost: maxCost
        });

        // Validate signature from signing key
        bytes32 structHash = _hashTypedDataV4(
            keccak256(abi.encode(
                PAYMASTER_APPROVAL_TYPEHASH,
                approval.sender,
                approval.target,
                approval.selector,
                approval.validUntil,
                approval.validAfter,
                approval.maxGasPrice,
                approval.maxCost
            ))
        );
        address recovered = ECDSA.recover(structHash, approvalSignature);
        require(recovered == signingKey, "VP: invalid sig");

        return ("", VPMHelpers._packValidationData(false, uint48(approval.validUntil), uint48(approval.validAfter)));
    }
}

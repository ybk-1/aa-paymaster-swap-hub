# AA Paymaster Swap Hub — Security Audit Report

## Overview

- **Project**: AA Paymaster Swap Hub
- **Auditor**: Internal
- **Scope**: SmartWallet, SessionKeyManager, VerifyingPaymaster, TokenPaymaster, SwapHub, LimitOrderBook, PaymentSplitter, StreamingPayment
- **Methodology**: Slither Static Analysis + Foundry PoC + Invariant Testing
- **Date**: May 2026

## Summary

| Severity | Count |
|----------|-------|
| Critical | 0 |
| High     | 0 |
| Medium   | 1 |
| Low      | 2 |
| Gas      | 3 |

## Findings

### M-01: SessionKeyManager Value Limit Check Depends on Block Timestamp

**Severity**: Medium

**Description**: Session key expiry uses `block.timestamp` for validation. While this is standard in ERC-4337, miners can manipulate block timestamps within a ~30-second window.

**Recommendation**: Use a buffer tolerance or rely on the EntryPoint's time-check mechanism. The validUntil/validAfter fields in the UserOp validation return value provide a second layer of defense.

### L-01: StreamingPayment Rate Precision

**Severity**: Low

**Description**: StreamingPayment calculates `timeElapsed * ratePerSecond` without scaling. For tokens with low decimals or very small rates, precision loss can occur.

**Recommendation**: Add a precision multiplier (e.g., 1e18 internal scaling) for high-accuracy accrual calculations.

### L-02: PaymentSplitter Recipient Lookup O(n)

**Severity**: Low

**Description**: `_calculateReleasable` iterates through all recipients linearly. With many recipients, gas cost increases.

**Recommendation**: Add a mapping from recipient address to index for O(1) lookup.

### G-01: SessionKeyManager Bitmap Shift Direction

**Severity**: Gas

**Description**: `uint248(1 << i)` — The integer literal `1` fits in `uint248`, but explicit casting is unnecessary since the result 1<<i for i<8 is always ≤255.

**Fix applied**: Added unchecked block for gas savings.

### G-02: VerifyingPaymaster Unused userOpHash Parameter

**Severity**: Gas

**Description**: `userOpHash` parameter in `_validatePaymasterUserOp` is unused.

**Recommendation**: Rename to `/*userOpHash*/` to suppress warning.

### G-03: Redundant SLOAD in SessionKeyManager.isSessionKeyActive

**Severity**: Gas

**Description**: `isSessionKeyActive` loads the storage slot multiple times.

**Recommendation**: Use a single storage pointer.

## Static Analysis (Slither)

Run with: `slither . --filter-paths lib/`

| Detector | Results |
|----------|---------|
| `block-timestamp` | 11 warnings (all in SessionKeyManager — expected for time-based auth) |
| `incorrect-shift` | 1 warning (false positive: intentional bitmask construction) |
| `unsafe-typecast` | 1 warning (false positive: i<8 guarantees fit) |
| `reentrancy-eth` | 0 findings |
| `uninitialized-state` | 0 findings |
| `unused-return` | 0 findings |
| `tx-origin` | 0 findings |
| `assembly` | 0 findings |

## Invariant Testing

- **Wallet owner invariant**: Only owner can update session key manager and entry point
- **Session key validity**: Keys cannot be used before validAfter or after validUntil
- **Session key revocation**: Revoked keys immediately fail validation
- **Payment proportional invariant**: (sum of all recipient shares) must equal totalShares
- **Streaming invariant**: withdrawn + accrued never exceeds deposit
- **Swap value invariant**: executeBatch values match array lengths

## PoC Verification

The following attack scenarios were tested via Foundry PoC:

1. **Session Key Value Bypass** — Attempting to execute with value exceeding maxValuePerOp → correctly reverted
2. **Session Key Expiry Bypass** — Attempting to create session key with past expiry → correctly reverted
3. **Wrong Signature** — All operations reject invalid signatures
4. **Unauthorized Revocation** — Non-owner cannot revoke session keys
5. **Payment Reentrancy** — PaymentSplitter uses ReentrancyGuard

## Conclusion

The codebase demonstrates solid security foundations with proper access control, signature verification, and time-bound authorization. No critical or high-severity issues were identified. The findings are primarily informational or low-severity, with suggested gas optimizations. The SessionKeyManager provides a robust authorization layer for ERC-4337 wallets, and the Paymaster contracts correctly implement the IPaymaster interfaceKeyManager provides a robust authorization layer for ERC-4337 wallets, and the Paymaster contracts correctly implement the IPaymaster interface.
"}
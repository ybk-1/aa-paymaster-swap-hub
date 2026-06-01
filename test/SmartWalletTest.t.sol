// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Test.sol";
import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "../src/account/SmartWallet.sol";
import "../src/account/SessionKeyManager.sol";

contract SmartWalletTest is Test {
    using MessageHashUtils for bytes32;

    SmartWallet public wallet;
    SessionKeyManager public skm;

    uint256 internal ownerKey = 0xAA11;
    uint256 internal sessionKeyKey = 0xBB22;
    uint256 internal userKey = 0xCC33;

    address public owner = vm.addr(ownerKey);
    address public sessionKey = vm.addr(sessionKeyKey);
    address public entryPoint = makeAddr("entryPoint");
    address public user = vm.addr(userKey);
    address public recipient = makeAddr("recipient");

    bytes4 internal constant EXECUTE_SELECTOR = bytes4(keccak256("execute(address,uint256,bytes)"));
    bytes32 internal constant EIP712_DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 internal constant SESSION_KEY_APPROVAL_TYPEHASH =
        keccak256("SessionKeyApproval(address sessionKey,uint48 validAfter,uint48 validUntil,address[] allowedTargets,bytes4[] allowedSelectors,uint192 maxValuePerOp)");

    function setUp() public {
        vm.warp(1000000);
        vm.startPrank(owner);
        SmartWallet impl = new SmartWallet();
        bytes memory initData = abi.encodeWithSelector(wallet.initialize.selector, owner, entryPoint);
        ERC1967Proxy proxy = new ERC1967Proxy(address(impl), initData);
        wallet = SmartWallet(payable(address(proxy)));
        skm = new SessionKeyManager(owner);
        wallet.setSessionKeyManager(address(skm));
        vm.stopPrank();
    }

    function test_Initialization() public {
        assertEq(wallet.owner(), owner);
        assertEq(wallet.entryPoint(), entryPoint);
        assertEq(address(wallet.sessionKeyManager()), address(skm));
    }

    function test_OwnerValidation_Succeeds() public {
        PackedUserOperation memory userOp = _buildUserOp("");
        bytes32 userOpHash = _hashUserOp(userOp);
        bytes32 toSign = userOpHash.toEthSignedMessageHash();
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(ownerKey, toSign);
        userOp.signature = abi.encodePacked(r, s, v);

        vm.prank(entryPoint);
        uint256 result = wallet.validateUserOp(userOp, userOpHash, 0);
        assertEq(result, 0, "owner sig should succeed");
    }

    function test_InvalidSignature_ReturnsFailure() public {
        PackedUserOperation memory userOp = _buildUserOp("");
        bytes32 userOpHash = _hashUserOp(userOp);
        bytes32 toSign = userOpHash.toEthSignedMessageHash();
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(userKey, toSign);
        userOp.signature = abi.encodePacked(r, s, v);

        vm.prank(entryPoint);
        uint256 result = wallet.validateUserOp(userOp, userOpHash, 0);
        assertEq(result, 1, "wrong sig should fail");
    }

    function test_Execute_SendsETH() public {
        vm.deal(address(wallet), 1 ether);
        vm.prank(entryPoint);
        wallet.execute(recipient, 0.5 ether, "");
        assertEq(recipient.balance, 0.5 ether);
    }

    function test_Execute_RevertWhen_NotEntryPoint() public {
        vm.expectRevert("SW: only entrypoint");
        wallet.execute(recipient, 0.1 ether, "");
    }

    function test_ExecuteBatch_SendsETH() public {
        vm.deal(address(wallet), 2 ether);

        address[] memory targets = new address[](2);
        targets[0] = recipient;
        targets[1] = user;
        uint256[] memory values = new uint256[](2);
        values[0] = 0.5 ether;
        values[1] = 1 ether;
        bytes[] memory datas = new bytes[](2);

        vm.prank(entryPoint);
        wallet.executeBatch(targets, values, datas);

        assertEq(recipient.balance, 0.5 ether);
        assertEq(user.balance, 1 ether);
    }

    function test_SessionKey_FullFlow() public {
        _createSessionKey();
        assertTrue(skm.isSessionKeyActive(sessionKey));

        bytes memory callData = abi.encodeWithSelector(wallet.execute.selector, recipient, 0.1 ether, "");
        PackedUserOperation memory userOp = _buildUserOp(callData);
        bytes32 userOpHash = _hashUserOp(userOp);
        bytes32 toSign = userOpHash.toEthSignedMessageHash();
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(sessionKeyKey, toSign);
        userOp.signature = abi.encodePacked(r, s, v);

        vm.prank(entryPoint);
        uint256 result = wallet.validateUserOp(userOp, userOpHash, 0);

        uint48 validUntil = uint48(result >> 160);
        assertTrue(validUntil > 0, "session key should be valid");
    }

    function test_SessionKey_ValueLimitExceeded_Fails() public {
        _createSessionKey();

        bytes memory callData = abi.encodeWithSelector(wallet.execute.selector, recipient, 5 ether, "");
        PackedUserOperation memory userOp = _buildUserOp(callData);
        bytes32 userOpHash = _hashUserOp(userOp);
        bytes32 toSign = userOpHash.toEthSignedMessageHash();
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(sessionKeyKey, toSign);
        userOp.signature = abi.encodePacked(r, s, v);

        vm.prank(entryPoint);
        uint256 result = wallet.validateUserOp(userOp, userOpHash, 0);
        assertEq(result & 1, 1, "value limit should cause failure");
    }

    function test_SessionKey_Revoke() public {
        _createSessionKey();

        vm.prank(owner);
        skm.revokeSessionKey(sessionKey);
        assertFalse(skm.isSessionKeyActive(sessionKey));
    }

    function test_SessionKey_Expired_Fails() public {
        bytes4[] memory selectors = new bytes4[](1);
        selectors[0] = EXECUTE_SELECTOR;
        address[] memory targets;

        SessionKeyManager.SessionKeyApproval memory approval = SessionKeyManager.SessionKeyApproval({
            sessionKey: sessionKey,
            validAfter: 0,
            validUntil: uint48(block.timestamp - 1),
            allowedTargets: targets,
            allowedSelectors: selectors,
            maxValuePerOp: 1 ether
        });

        bytes32 digest = _hashApproval(approval);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(ownerKey, digest);

        vm.prank(sessionKey);
        vm.expectRevert("SKM: already expired");
        skm.createSessionKey(approval, abi.encodePacked(r, s, v));
    }

    /* ──────────────── Helpers ──────────────── */
    function _buildUserOp(bytes memory _callData) internal view returns (PackedUserOperation memory) {
        return PackedUserOperation({
            sender: address(wallet),
            nonce: 0,
            initCode: "",
            callData: _callData,
            accountGasLimits: bytes32(uint256(1e6)),
            preVerificationGas: 50000,
            gasFees: bytes32(uint256(1e12)),
            paymasterAndData: "",
            signature: ""
        });
    }

    function _hashUserOp(PackedUserOperation memory) internal view returns (bytes32) {
        return keccak256(abi.encode(address(wallet), block.chainid));
    }

    function _domainSeparator() internal view returns (bytes32) {
        return keccak256(abi.encode(
            EIP712_DOMAIN_TYPEHASH,
            keccak256(bytes("SessionKeyManager")),
            keccak256(bytes("1")),
            block.chainid,
            address(skm)
        ));
    }

    function _hashApproval(SessionKeyManager.SessionKeyApproval memory approval) internal view returns (bytes32) {
        bytes32 structHash = keccak256(abi.encode(
            SESSION_KEY_APPROVAL_TYPEHASH,
            approval.sessionKey,
            approval.validAfter,
            approval.validUntil,
            keccak256(abi.encodePacked(approval.allowedTargets)),
            keccak256(abi.encodePacked(approval.allowedSelectors)),
            approval.maxValuePerOp
        ));
        return keccak256(abi.encodePacked("\x19\x01", _domainSeparator(), structHash));
    }

    function _createSessionKey() internal {
        bytes4[] memory selectors = new bytes4[](1);
        selectors[0] = EXECUTE_SELECTOR;
        address[] memory targets;

        SessionKeyManager.SessionKeyApproval memory approval = SessionKeyManager.SessionKeyApproval({
            sessionKey: sessionKey,
            validAfter: 0,
            validUntil: uint48(block.timestamp + 1 days),
            allowedTargets: targets,
            allowedSelectors: selectors,
            maxValuePerOp: 1 ether
        });

        bytes32 digest = _hashApproval(approval);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(ownerKey, digest);

        vm.prank(sessionKey);
        skm.createSessionKey(approval, abi.encodePacked(r, s, v));
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Test.sol";
import "../src/swap/LimitOrderBook.sol";
import "../src/swap/SwapHub.sol";
import "../src/payment/PaymentSplitter.sol";
import "../src/payment/StreamingPayment.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title TestERC20 - Simple ERC20 for testing
contract TestERC20 is ERC20 {
    constructor(string memory name, string memory symbol) ERC20(name, symbol) {}
    function mint(address to, uint256 amount) external { _mint(to, amount); }
}

contract LimitOrderBookTest is Test {
    LimitOrderBook public lob;
    TestERC20 public tokenA;
    TestERC20 public tokenB;

    uint256 internal makerKey = 0xD111;
    uint256 internal takerKey = 0xE222;
    address public maker = vm.addr(makerKey);
    address public taker = vm.addr(takerKey);

    bytes32 internal constant EIP712_DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 internal constant ORDER_TYPEHASH =
        keccak256("OrderInput(address tokenIn,address tokenOut,uint256 amountIn,uint256 amountOut,uint256 deadline,uint8 side)");

    function setUp() public {
        lob = new LimitOrderBook();
        tokenA = new TestERC20("TokenA", "TKA");
        tokenB = new TestERC20("TokenB", "TKB");

        tokenA.mint(maker, 1000 ether);
        tokenB.mint(taker, 1000 ether);

        vm.prank(maker); tokenA.approve(address(lob), 1000 ether);
        vm.prank(taker); tokenB.approve(address(lob), 1000 ether);
    }

    function test_CreateAndFillOrder() public {
        LimitOrderBook.OrderInput memory input = LimitOrderBook.OrderInput({
            tokenIn: address(tokenA),
            tokenOut: address(tokenB),
            amountIn: 100 ether,
            amountOut: 200 ether,
            deadline: block.timestamp + 1 days,
            side: LimitOrderBook.OrderSide.SELL
        });

        bytes32 digest = _hashOrder(input);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(makerKey, digest);

        uint256 orderId = lob.createOrder(input, abi.encodePacked(r, s, v));
        assertEq(orderId, 1);

        LimitOrderBook.Order memory order = lob.getOrder(orderId);
        assertEq(order.amountOut, 200 ether);
    }

    function test_FillOrder() public {
        _createOrder();

        vm.prank(taker);
        lob.fillOrder(1, 100 ether);

        assertTrue(tokenA.balanceOf(taker) >= 100 ether);
        assertTrue(tokenB.balanceOf(maker) >= 100 ether);
    }

    function test_CancelOrder() public {
        _createOrder();

        vm.prank(maker);
        lob.cancelOrder(1);

        assertFalse(lob.isOrderActive(1));
    }

    function _createOrder() internal {
        LimitOrderBook.OrderInput memory input = LimitOrderBook.OrderInput({
            tokenIn: address(tokenA),
            tokenOut: address(tokenB),
            amountIn: 100 ether,
            amountOut: 200 ether,
            deadline: block.timestamp + 1 days,
            side: LimitOrderBook.OrderSide.SELL
        });
        bytes32 digest = _hashOrder(input);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(makerKey, digest);
        lob.createOrder(input, abi.encodePacked(r, s, v));
    }

    function _domainSeparator() internal view returns (bytes32) {
        return keccak256(abi.encode(
            EIP712_DOMAIN_TYPEHASH,
            keccak256(bytes("LimitOrderBook")),
            keccak256(bytes("1")),
            block.chainid,
            address(lob)
        ));
    }

    function _hashOrder(LimitOrderBook.OrderInput memory input) internal view returns (bytes32) {
        bytes32 structHash = keccak256(abi.encode(
            ORDER_TYPEHASH,
            input.tokenIn,
            input.tokenOut,
            input.amountIn,
            input.amountOut,
            input.deadline,
            input.side
        ));
        return keccak256(abi.encodePacked("\x19\x01", _domainSeparator(), structHash));
    }
}

contract PaymentSplitterTest is Test {
    PaymentSplitter public splitter;
    address public owner = makeAddr("owner");
    address public alice = makeAddr("alice");
    address public bob = makeAddr("bob");

    function setUp() public {
        vm.deal(owner, 100 ether);
        vm.prank(owner);
        splitter = new PaymentSplitter(owner, PaymentSplitter.SplitMode.PROPORTIONAL);

        vm.prank(owner);
        splitter.addRecipient(alice, 6000); // 60%
        vm.prank(owner);
        splitter.addRecipient(bob, 4000);    // 40%
    }

    function test_PayAndReleaseETH() public {
        vm.deal(owner, 10 ether);
        vm.prank(owner);
        splitter.payETH{value: 10 ether}();

        assertEq(address(splitter).balance, 10 ether);

        vm.prank(alice);
        splitter.release(address(0), payable(alice));

        uint256 aliceExpected = (address(splitter).balance + 10 ether) * 6000 / 10000;
        // Actually the release just gives alice her share from the total received
        // Total received = 10 ether, alice share = 60% = 6 ether
        assertEq(alice.balance, 6 ether);

        vm.prank(bob);
        splitter.release(address(0), payable(bob));
        assertEq(bob.balance, 4 ether);
    }

    function test_GetReleasable() public {
        vm.deal(owner, 10 ether);
        vm.prank(owner);
        splitter.payETH{value: 10 ether}();

        assertEq(splitter.getReleasable(address(0), alice), 6 ether);
        assertEq(splitter.getReleasable(address(0), bob), 4 ether);
    }
}

contract StreamingPaymentTest is Test {
    StreamingPayment public sp;
    TestERC20 public token;

    address public sender = makeAddr("sender");
    address public recipient = makeAddr("recipient");

    function setUp() public {
        sp = new StreamingPayment();
        token = new TestERC20("Test", "TST");
        token.mint(sender, 1000 ether);
        vm.prank(sender); token.approve(address(sp), 1000 ether);
    }

    function test_CreateAndWithdrawStream() public {
        vm.prank(sender);
        uint256 streamId = sp.createStream(recipient, address(token), 1 ether, 100 ether);
        assertEq(streamId, 1);

        vm.warp(block.timestamp + 5);

        vm.prank(recipient);
        sp.withdraw(streamId);

        assertTrue(token.balanceOf(recipient) > 0);
        assertEq(token.balanceOf(recipient), 5 ether);
    }

    function test_CreateAndCancel() public {
        vm.prank(sender);
        uint256 streamId = sp.createStream(recipient, address(token), 1 ether, 100 ether);
        assertEq(streamId, 1);

        vm.warp(block.timestamp + 5);

        vm.prank(sender);
        sp.cancelStream(streamId);

        // Recipient should have accrued some tokens
        assertTrue(token.balanceOf(recipient) > 0);
        // Sender should get refund of remaining
        assertTrue(token.balanceOf(sender) > 900 ether);
    }
}

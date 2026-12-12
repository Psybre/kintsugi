// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {KintsugiRescue} from "../src/KintsugiRescue.sol";

contract MockUSDC is ERC20 {
    constructor() ERC20("USD Coin", "USDC") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amt) external {
        _mint(to, amt);
    }
}

contract KintsugiRescueTest is Test {
    event FragmentRegistered(uint256 indexed fragmentId, bytes32 originalBlobId);
    event Funded(uint256 indexed fragmentId, address indexed patron, uint256 amount, uint256 newPool);
    event Mended(
        uint256 indexed fragmentId,
        uint256 indexed cycle,
        address indexed rescuer,
        uint256 amount,
        bytes32 blobId,
        uint64 morseRevision,
        bytes32 suiObjectId,
        uint256 patrons
    );

    MockUSDC usdc;
    KintsugiRescue rescue;
    address owner = address(this);
    address verifier = makeAddr("verifier");
    address patronA = makeAddr("patronA");
    address patronB = makeAddr("patronB");
    address rescuer = makeAddr("rescuer");

    uint256 constant ID = 7;
    bytes32 constant BLOB = keccak256("shard-07");
    bytes32 constant OBJ = keccak256("sui-object");
    uint256 constant ONE = 1e6;

    function setUp() public {
        usdc = new MockUSDC();
        rescue = new KintsugiRescue(address(usdc), verifier);
        rescue.registerFragment(ID, BLOB);
        usdc.mint(patronA, 10 * ONE);
        usdc.mint(patronB, 10 * ONE);
        vm.prank(patronA);
        usdc.approve(address(rescue), type(uint256).max);
        vm.prank(patronB);
        usdc.approve(address(rescue), type(uint256).max);
    }

    function _fund(address who, uint256 amt) internal {
        vm.prank(who);
        rescue.fund(ID, amt);
    }

    // ---- register ----
    function test_register_storesAndEmits() public {
        vm.expectEmit(true, false, false, true);
        emit FragmentRegistered(8, BLOB);
        rescue.registerFragment(8, BLOB);
        assertEq(rescue.originalBlobId(8), BLOB);
    }

    function test_register_twiceReverts() public {
        vm.expectRevert(KintsugiRescue.AlreadyRegistered.selector);
        rescue.registerFragment(ID, BLOB);
    }

    function test_register_onlyOwner() public {
        vm.prank(patronA);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, patronA));
        rescue.registerFragment(9, BLOB);
    }

    function test_register_zeroBlobReverts() public {
        vm.expectRevert(KintsugiRescue.ZeroBlobId.selector);
        rescue.registerFragment(9, bytes32(0));
    }

    // ---- fund ----
    function test_fund_addsToPoolAndCountsPatrons() public {
        vm.expectEmit(true, true, false, true);
        emit Funded(ID, patronA, 3 * ONE, 3 * ONE);
        _fund(patronA, 3 * ONE);
        _fund(patronB, 2 * ONE);
        assertEq(rescue.pool(ID), 5 * ONE);
        assertEq(rescue.patronCount(ID), 2);
        assertEq(usdc.balanceOf(address(rescue)), 5 * ONE);
    }

    function test_fund_zeroReverts() public {
        vm.prank(patronA);
        vm.expectRevert(KintsugiRescue.ZeroAmount.selector);
        rescue.fund(ID, 0);
    }

    function test_fund_unknownFragmentReverts() public {
        vm.prank(patronA);
        vm.expectRevert(KintsugiRescue.UnknownFragment.selector);
        rescue.fund(99, ONE);
    }

    // ---- release ----
    function test_release_paysAllAndResets() public {
        _fund(patronA, 3 * ONE);
        _fund(patronB, 2 * ONE);

        vm.expectEmit(true, true, true, true);
        emit Mended(ID, 1, rescuer, 5 * ONE, BLOB, 1, OBJ, 2);
        vm.prank(verifier);
        rescue.release(ID, rescuer, BLOB, 1, OBJ);

        assertEq(usdc.balanceOf(rescuer), 5 * ONE);
        assertEq(rescue.pool(ID), 0);
        assertEq(rescue.patronCount(ID), 0);
        assertEq(rescue.restorations(ID), 1);
        assertEq(usdc.balanceOf(address(rescue)), 0);
    }

    function test_release_wrongBlobReverts() public {
        _fund(patronA, ONE);
        vm.prank(verifier);
        vm.expectRevert(KintsugiRescue.BlobMismatch.selector);
        rescue.release(ID, rescuer, keccak256("other"), 1, OBJ);
        assertEq(rescue.pool(ID), ONE);
    }

    function test_release_notVerifierReverts() public {
        _fund(patronA, ONE);
        vm.prank(rescuer);
        vm.expectRevert(KintsugiRescue.NotVerifier.selector);
        rescue.release(ID, rescuer, BLOB, 1, OBJ);
        // owner is not the verifier either
        vm.expectRevert(KintsugiRescue.NotVerifier.selector);
        rescue.release(ID, rescuer, BLOB, 1, OBJ);
    }

    function test_release_emptyPoolReverts() public {
        vm.prank(verifier);
        vm.expectRevert(KintsugiRescue.EmptyPool.selector);
        rescue.release(ID, rescuer, BLOB, 1, OBJ);
    }

    function test_release_unknownFragmentReverts() public {
        vm.prank(verifier);
        vm.expectRevert(KintsugiRescue.UnknownFragment.selector);
        rescue.release(99, rescuer, BLOB, 1, OBJ);
    }

    function test_release_doubleReleaseRevertsOnEmptyPool() public {
        _fund(patronA, ONE);
        vm.startPrank(verifier);
        rescue.release(ID, rescuer, BLOB, 1, OBJ);
        vm.expectRevert(KintsugiRescue.EmptyPool.selector);
        rescue.release(ID, rescuer, BLOB, 1, OBJ);
        vm.stopPrank();
        assertEq(usdc.balanceOf(rescuer), ONE);
    }

    function test_release_secondCycleIncrementsAndRefunds() public {
        _fund(patronA, ONE);
        vm.prank(verifier);
        rescue.release(ID, rescuer, BLOB, 1, OBJ);

        _fund(patronB, 4 * ONE);
        vm.expectEmit(true, true, true, true);
        emit Mended(ID, 2, rescuer, 4 * ONE, BLOB, 2, OBJ, 1);
        vm.prank(verifier);
        rescue.release(ID, rescuer, BLOB, 2, OBJ);
        assertEq(rescue.restorations(ID), 2);
        assertEq(usdc.balanceOf(rescuer), 5 * ONE);
    }

    function test_release_zeroRescuerReverts() public {
        _fund(patronA, ONE);
        vm.prank(verifier);
        vm.expectRevert(KintsugiRescue.ZeroAddress.selector);
        rescue.release(ID, address(0), BLOB, 1, OBJ);
    }

    // ---- admin ----
    function test_sweep_onlyOwner() public {
        _fund(patronA, ONE);
        vm.prank(patronA);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, patronA));
        rescue.sweep(ID, patronA);
    }

    function test_sweep_ownerRecoversPool() public {
        _fund(patronA, 2 * ONE);
        address to = makeAddr("treasury");
        rescue.sweep(ID, to);
        assertEq(usdc.balanceOf(to), 2 * ONE);
        assertEq(rescue.pool(ID), 0);
        assertEq(rescue.patronCount(ID), 0);
        vm.expectRevert(KintsugiRescue.EmptyPool.selector);
        rescue.sweep(ID, to);
    }

    function test_setVerifier() public {
        address v2 = makeAddr("v2");
        rescue.setVerifier(v2);
        _fund(patronA, ONE);
        vm.prank(verifier);
        vm.expectRevert(KintsugiRescue.NotVerifier.selector);
        rescue.release(ID, rescuer, BLOB, 1, OBJ);
        vm.prank(v2);
        rescue.release(ID, rescuer, BLOB, 1, OBJ);
    }

    function test_setVerifier_onlyOwner() public {
        vm.prank(patronA);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, patronA));
        rescue.setVerifier(patronA);
    }

    function test_constructor_zeroAddressReverts() public {
        vm.expectRevert(KintsugiRescue.ZeroAddress.selector);
        new KintsugiRescue(address(0), verifier);
        vm.expectRevert(KintsugiRescue.ZeroAddress.selector);
        new KintsugiRescue(address(usdc), address(0));
    }

    // ---- fuzz ----
    function testFuzz_releasePaysExactPool(uint96 a, uint96 b) public {
        a = uint96(bound(a, 1, 10 * ONE));
        b = uint96(bound(b, 1, 10 * ONE));
        _fund(patronA, a);
        _fund(patronB, b);
        vm.prank(verifier);
        rescue.release(ID, rescuer, BLOB, 1, OBJ);
        assertEq(usdc.balanceOf(rescuer), uint256(a) + b);
        assertEq(usdc.balanceOf(address(rescue)), 0);
    }
}

/// USDC-like token that burns 10% on transfer: the pool must credit what was really received.
contract FeeToken is ERC20 {
    constructor() ERC20("Fee", "FEE") {}

    function mint(address to, uint256 a) external {
        _mint(to, a);
    }

    function _update(address from, address to, uint256 v) internal override {
        if (from != address(0) && to != address(0)) {
            uint256 fee = v / 10;
            super._update(from, address(0), fee);
            v -= fee;
        }
        super._update(from, to, v);
    }
}

contract FeeTokenTest is Test {
    function test_fund_creditsReceivedAmountOnly() public {
        FeeToken t = new FeeToken();
        KintsugiRescue r = new KintsugiRescue(address(t), address(0xBEEF));
        r.registerFragment(1, keccak256("x"));
        address p = address(0xA11CE);
        t.mint(p, 100e6);
        vm.startPrank(p);
        t.approve(address(r), type(uint256).max);
        r.fund(1, 100e6);
        vm.stopPrank();
        assertEq(r.pool(1), 90e6);
        assertEq(t.balanceOf(address(r)), 90e6);
    }
}

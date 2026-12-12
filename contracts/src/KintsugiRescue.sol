// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title KintsugiRescue
/// @notice Patrons pledge USDC to a broken shard of the artwork. The verifier releases the
///         whole pool to the rescuer only when the restored Walrus blob ID equals the
///         original one registered for that shard.
/// @dev USDC is used through its ERC-20 interface (6 decimals). Never msg.value (native is 18 dec).
contract KintsugiRescue is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    error NotVerifier();
    error UnknownFragment();
    error AlreadyRegistered();
    error BlobMismatch();
    error EmptyPool();
    error ZeroAmount();
    error ZeroAddress();
    error ZeroBlobId();

    IERC20 public immutable usdc;
    address public verifier;

    mapping(uint256 => bytes32) public originalBlobId;
    mapping(uint256 => uint256) public pool; // USDC (6 dec)
    mapping(uint256 => uint256) public restorations;
    mapping(uint256 => uint256) public patronCount; // pledges in the current cycle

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
    event VerifierChanged(address indexed previousVerifier, address indexed newVerifier);
    event Swept(uint256 indexed fragmentId, address indexed to, uint256 amount);

    modifier onlyVerifier() {
        if (msg.sender != verifier) revert NotVerifier();
        _;
    }

    constructor(address usdc_, address verifier_) Ownable(msg.sender) {
        if (usdc_ == address(0) || verifier_ == address(0)) revert ZeroAddress();
        usdc = IERC20(usdc_);
        verifier = verifier_;
        emit VerifierChanged(address(0), verifier_);
    }

    /// @notice Register the original blob ID of a shard. Once per shard.
    function registerFragment(uint256 fragmentId, bytes32 blobId) external onlyOwner {
        if (blobId == bytes32(0)) revert ZeroBlobId();
        if (originalBlobId[fragmentId] != bytes32(0)) revert AlreadyRegistered();
        originalBlobId[fragmentId] = blobId;
        emit FragmentRegistered(fragmentId, blobId);
    }

    /// @notice Pledge USDC (6 decimals) to a shard. Caller must have approved this contract.
    function fund(uint256 fragmentId, uint256 amount) external nonReentrant {
        if (originalBlobId[fragmentId] == bytes32(0)) revert UnknownFragment();
        if (amount == 0) revert ZeroAmount();
        uint256 before = usdc.balanceOf(address(this));
        usdc.safeTransferFrom(msg.sender, address(this), amount);
        amount = usdc.balanceOf(address(this)) - before; // credit what was really received
        if (amount == 0) revert ZeroAmount();
        uint256 newPool = pool[fragmentId] + amount;
        pool[fragmentId] = newPool;
        patronCount[fragmentId] += 1;
        emit Funded(fragmentId, msg.sender, amount, newPool);
    }

    /// @notice Pay the whole pool to the rescuer if the restored blob ID matches the original.
    function release(
        uint256 fragmentId,
        address rescuer,
        bytes32 restoredBlobId,
        uint64 morseRevision,
        bytes32 suiObjectId
    ) external onlyVerifier nonReentrant {
        bytes32 original = originalBlobId[fragmentId];
        if (original == bytes32(0)) revert UnknownFragment();
        if (restoredBlobId != original) revert BlobMismatch();
        if (rescuer == address(0)) revert ZeroAddress();
        uint256 amount = pool[fragmentId];
        if (amount == 0) revert EmptyPool();

        uint256 patrons = patronCount[fragmentId];
        uint256 cycle = restorations[fragmentId] + 1;
        pool[fragmentId] = 0;
        patronCount[fragmentId] = 0;
        restorations[fragmentId] = cycle;

        usdc.safeTransfer(rescuer, amount);
        emit Mended(fragmentId, cycle, rescuer, amount, restoredBlobId, morseRevision, suiObjectId, patrons);
    }

    function setVerifier(address v) external onlyOwner {
        if (v == address(0)) revert ZeroAddress();
        emit VerifierChanged(verifier, v);
        verifier = v;
    }

    /// @notice Recover an unused pool (e.g. a shard that will never be restored).
    function sweep(uint256 fragmentId, address to) external onlyOwner nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        uint256 amount = pool[fragmentId];
        if (amount == 0) revert EmptyPool();
        pool[fragmentId] = 0;
        patronCount[fragmentId] = 0;
        usdc.safeTransfer(to, amount);
        emit Swept(fragmentId, to, amount);
    }
}

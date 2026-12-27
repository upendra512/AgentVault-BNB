// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.26;

import {FHE, euint64, ebool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @notice Draft encrypted allowance reservation, BSC testnet only. No funds
/// are held or transferred. Not compiled or audited; do not use in production.
contract ConfidentialAllowance is ZamaBscConfig {
    address public immutable owner;
    address public immutable agent;
    bool public paused;
    uint256 public epoch;
    bool public configured;
    euint64 private remaining;
    euint64 private approvalThreshold;
    mapping(address => bool) public recipientAllowed;
    mapping(bytes32 => bool) public consumed;
    mapping(uint256 => mapping(bytes32 => bool)) public usedNonce;
    mapping(bytes32 => bool) public humanApproved;
    mapping(bytes32 => ebool) private decisions;

    error Unauthorized();
    error InvalidRequest();
    event Evaluated(bytes32 indexed requestId);

    constructor(address agentAddress) {
        if (block.chainid != 97) revert InvalidRequest();
        if (agentAddress == address(0)) revert InvalidRequest();
        owner = msg.sender;
        agent = agentAddress;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    function setPaused(bool value) external onlyOwner { paused = value; }

    function setRecipient(address recipient, bool allowed) external onlyOwner {
        recipientAllowed[recipient] = allowed;
    }

    /// @dev Owner explicitly opens an epoch. No automatic rollover.
    function configure(
        uint256 newEpoch,
        externalEuint64 encryptedLimit,
        externalEuint64 encryptedThreshold,
        bytes calldata proof
    ) external onlyOwner {
        if (configured && newEpoch <= epoch) revert InvalidRequest();
        remaining = FHE.fromExternal(encryptedLimit, proof);
        euint64 proposedThreshold = FHE.fromExternal(encryptedThreshold, proof);
        approvalThreshold = FHE.select(FHE.le(proposedThreshold, remaining), proposedThreshold, remaining);
        epoch = newEpoch;
        configured = true;
        FHE.allowThis(remaining);
        FHE.allow(remaining, owner);
        FHE.allowThis(approvalThreshold);
        FHE.allow(approvalThreshold, owner);
    }

    /// @dev Approval is tied to epoch, recipient and exact encrypted handle.
    function requestId(uint256 requestEpoch, address recipient, bytes32 nonce, externalEuint64 amount)
        public view returns (bytes32)
    {
        return keccak256(abi.encode(address(this), agent, requestEpoch, recipient, nonce, amount));
    }

    function approve(bytes32 id) external onlyOwner {
        if (consumed[id]) revert InvalidRequest();
        humanApproved[id] = true;
    }

    function reserve(
        uint256 requestEpoch,
        address recipient,
        bytes32 nonce,
        externalEuint64 encryptedAmount,
        bytes calldata proof
    ) external {
        if (msg.sender != agent) revert Unauthorized();
        bytes32 id = requestId(requestEpoch, recipient, nonce, encryptedAmount);
        if (!configured || paused || requestEpoch != epoch || !recipientAllowed[recipient] || consumed[id] || usedNonce[requestEpoch][nonce])
            revert InvalidRequest();

        euint64 amount = FHE.fromExternal(encryptedAmount, proof);
        ebool within = FHE.le(amount, remaining);
        ebool positive = FHE.gt(amount, FHE.asEuint64(0));
        ebool thresholdMet = FHE.le(amount, approvalThreshold);
        ebool allowed = FHE.and(FHE.and(within, positive), FHE.or(thresholdMet, FHE.asEbool(humanApproved[id])));
        // Select zero when disallowed before subtraction; prevents underflow.
        remaining = FHE.sub(remaining, FHE.select(allowed, amount, FHE.asEuint64(0)));
        decisions[id] = allowed;
        consumed[id] = true;
        usedNonce[requestEpoch][nonce] = true;
        FHE.allowThis(remaining);
        FHE.allow(remaining, owner);
        FHE.allowThis(allowed);
        FHE.allow(allowed, owner);
        emit Evaluated(id);
    }

    function getRemaining() external view onlyOwner returns (euint64) { return remaining; }
    function getDecision(bytes32 id) external view onlyOwner returns (ebool) {
        if (!consumed[id]) revert InvalidRequest();
        return decisions[id];
    }
}

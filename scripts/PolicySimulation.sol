// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.26;

import {ConfidentialAllowance} from "../contracts/ConfidentialAllowance.sol";
import {externalEuint64, euint64, ebool} from "@fhevm/solidity/lib/FHE.sol";

/// Separate caller for the agent role in a single RPC simulation.
contract SimulationAgent {
    function checkOwnerOnly(ConfidentialAllowance policy, bytes32 id) external view {
        try policy.getRemaining() returns (euint64) { revert("agent obtained balance"); }
        catch(bytes memory reason) { require(bytes4(reason) == ConfidentialAllowance.Unauthorized.selector); }
        try policy.getDecision(id) returns (ebool) { revert("agent obtained decision"); }
        catch(bytes memory reason) { require(bytes4(reason) == ConfidentialAllowance.Unauthorized.selector); }
    }

    function attempt(ConfidentialAllowance policy, bytes32 nonce, externalEuint64 amount,
                     bytes memory proof) external {
        policy.reserve(1, address(this), nonce, amount, proof);
    }
}

/// Only used as creation calldata for eth_call. No live contract state is changed.
/// Handles attest to FHE operation dispatch, never to a decrypted result.
contract PolicySimulation {
    struct Input { externalEuint64 amount; bytes proof; }
    constructor(externalEuint64 limit, externalEuint64 threshold, bytes memory proof,
                Input memory first, Input memory second) {
        require(block.chainid == 97);
        SimulationAgent agent = new SimulationAgent();
        ConfidentialAllowance policy = new ConfidentialAllowance(address(agent));
        policy.configure(1, limit, threshold, proof);
        require(policy.configured() && policy.epoch() == 1);
        expectRejection(policy, agent, first, bytes32(uint256(1)));
        policy.setRecipient(address(agent), true);
        policy.setPaused(true);
        expectRejection(policy, agent, first, bytes32(uint256(1)));
        policy.setPaused(false);
        evaluate(policy, agent, first, bytes32(uint256(1)));
        evaluate(policy, agent, second, bytes32(uint256(2)));
        checkApproval(policy, agent, first, second);
        // A previous approval cannot migrate to the next epoch.
        bytes32 oldId = policy.requestId(1, address(agent), bytes32(uint256(4)), second.amount);
        policy.approve(oldId);
        policy.configure(2, limit, threshold, proof);
        require(policy.epoch() == 2 && !policy.humanApproved(
            policy.requestId(2, address(agent), bytes32(uint256(4)), second.amount)));
        expectRejection(policy, agent, second, bytes32(uint256(4)));
        bytes memory result = abi.encode(address(this), address(agent), address(policy),
                                       keccak256("AgentVault:simulation:v2"));
        assembly { return(add(result, 32), mload(result)) }
    }

    function checkApproval(ConfidentialAllowance policy, SimulationAgent agent,
                           Input memory first, Input memory second) private {
        bytes32 nonce = bytes32(uint256(3));
        bytes32 id = policy.requestId(1, address(agent), nonce, second.amount);
        policy.approve(id);
        require(policy.humanApproved(id));
        require(!policy.humanApproved(policy.requestId(1, address(agent), nonce, first.amount)));
        require(!policy.humanApproved(policy.requestId(1, address(this), nonce, second.amount)));
        require(!policy.humanApproved(policy.requestId(1, address(agent), bytes32(uint256(4)), second.amount)));
        evaluate(policy, agent, second, nonce);
        agent.checkOwnerOnly(policy, id);
        expectRejection(policy, agent, first, nonce);
        try policy.approve(id) { revert("consumed approval"); }
        catch(bytes memory reason) { require(bytes4(reason) == ConfidentialAllowance.InvalidRequest.selector); }
    }

    function expectRejection(ConfidentialAllowance policy, SimulationAgent agent,
                             Input memory input, bytes32 nonce) private {
        try agent.attempt(policy, nonce, input.amount, input.proof) { revert("accepted invalid request"); }
        catch(bytes memory reason) {
            require(bytes4(reason) == ConfidentialAllowance.InvalidRequest.selector);
        }
    }

    function evaluate(ConfidentialAllowance policy, SimulationAgent agent,
                      Input memory input, bytes32 nonce) private {
        bytes32 id = policy.requestId(1, address(agent), nonce, input.amount);
        agent.attempt(policy, nonce, input.amount, input.proof);
        require(policy.consumed(id) && policy.usedNonce(1, nonce));
        require(ebool.unwrap(policy.getDecision(id)) != bytes32(0));
        require(euint64.unwrap(policy.getRemaining()) != bytes32(0));
        expectRejection(policy, agent, input, nonce);
        try policy.reserve(1, address(agent), nonce, input.amount, input.proof) { revert("wrong role accepted"); }
        catch(bytes memory reason) {
            require(bytes4(reason) == ConfidentialAllowance.Unauthorized.selector);
        }
    }
}

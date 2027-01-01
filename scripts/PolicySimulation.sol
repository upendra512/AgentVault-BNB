// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.26;

import {ConfidentialAllowance} from "../contracts/ConfidentialAllowance.sol";
import {externalEuint64, euint64, ebool} from "@fhevm/solidity/lib/FHE.sol";

/// Separate caller for the agent role in a single RPC simulation.
contract SimulationAgent {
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
        bytes memory result = abi.encode(address(this), address(agent), address(policy),
                                       keccak256("AgentVault:simulation:v1"));
        assembly { return(add(result, 32), mload(result)) }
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

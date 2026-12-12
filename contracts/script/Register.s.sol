// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {stdJson} from "forge-std/StdJson.sol";
import {KintsugiRescue} from "../src/KintsugiRescue.sol";

/// Registers every fragment of config/fragments.<FRAGMENTS_NETWORK>.json on the contract at RESCUE_CONTRACT_ADDRESS.
/// FRAGMENTS_NETWORK (storage side) defaults to KINTSUGI_NETWORK, then testnet. The chain is whatever --rpc-url points at,
/// so mainnet-stored shards can be registered on the Arc testnet contract.
/// Env: DEPLOYER_PRIVATE_KEY, RESCUE_CONTRACT_ADDRESS, optional KINTSUGI_NETWORK,
/// optional FRAGMENT_IDS="7" or "7,8" to register only those (mainnet registers a single shard).
contract Register is Script {
    using stdJson for string;

    function run() external {
        string memory net = vm.envOr("FRAGMENTS_NETWORK", vm.envOr("KINTSUGI_NETWORK", string("testnet")));
        string memory json = vm.readFile(string.concat(vm.projectRoot(), "/../config/fragments.", net, ".json"));
        KintsugiRescue rescue = KintsugiRescue(vm.envAddress("RESCUE_CONTRACT_ADDRESS"));
        uint256 pk = vm.envUint("DEPLOYER_PRIVATE_KEY");

        uint256[] memory only = vm.envOr("FRAGMENT_IDS", ",", new uint256[](0));
        uint256 n = 0;
        while (json.keyExists(string.concat(".fragments[", vm.toString(n), "].id"))) n++;

        vm.startBroadcast(pk);
        for (uint256 i = 0; i < n; i++) {
            string memory base = string.concat(".fragments[", vm.toString(i), "]");
            uint256 id = json.readUint(string.concat(base, ".id"));
            if (!_selected(only, id)) continue;
            bytes32 blobId = json.readBytes32(string.concat(base, ".originalBlobIdHex"));
            if (rescue.originalBlobId(id) == bytes32(0)) {
                rescue.registerFragment(id, blobId);
                console2.log("registered", id);
            }
        }
        vm.stopBroadcast();
    }

    function _selected(uint256[] memory only, uint256 id) internal pure returns (bool) {
        if (only.length == 0) return true;
        for (uint256 i = 0; i < only.length; i++) if (only[i] == id) return true;
        return false;
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {stdJson} from "forge-std/StdJson.sol";
import {KintsugiRescue} from "../src/KintsugiRescue.sol";

/// Registers every fragment of config/fragments.<NETWORK>.json (default: testnet).
/// Env: DEPLOYER_PRIVATE_KEY, RESCUE_CONTRACT_ADDRESS, optional KINTSUGI_NETWORK
contract Register is Script {
    using stdJson for string;

    function run() external {
        string memory net = vm.envOr("KINTSUGI_NETWORK", string("testnet"));
        string memory json = vm.readFile(string.concat(vm.projectRoot(), "/../config/fragments.", net, ".json"));
        KintsugiRescue rescue = KintsugiRescue(vm.envAddress("RESCUE_CONTRACT_ADDRESS"));
        uint256 pk = vm.envUint("DEPLOYER_PRIVATE_KEY");

        // Optional FRAGMENT_IDS filter is not needed: skip ones already registered.
        uint256 n = 0;
        while (json.keyExists(string.concat(".fragments[", vm.toString(n), "].id"))) n++;

        vm.startBroadcast(pk);
        for (uint256 i = 0; i < n; i++) {
            string memory base = string.concat(".fragments[", vm.toString(i), "]");
            uint256 id = json.readUint(string.concat(base, ".id"));
            bytes32 blobId = json.readBytes32(string.concat(base, ".originalBlobIdHex"));
            if (rescue.originalBlobId(id) == bytes32(0)) {
                rescue.registerFragment(id, blobId);
                console2.log("registered", id);
            }
        }
        vm.stopBroadcast();
    }
}

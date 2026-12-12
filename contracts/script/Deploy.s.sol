// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {KintsugiRescue} from "../src/KintsugiRescue.sol";

/// forge script script/Deploy.s.sol --rpc-url $ARC_TESTNET_RPC --broadcast
/// Env: DEPLOYER_PRIVATE_KEY, USDC_ADDRESS, VERIFIER (verifier address)
contract Deploy is Script {
    function run() external returns (KintsugiRescue rescue) {
        uint256 pk = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address usdc = vm.envAddress("USDC_ADDRESS");
        address verifier = vm.envAddress("VERIFIER");
        vm.startBroadcast(pk);
        rescue = new KintsugiRescue(usdc, verifier);
        vm.stopBroadcast();
        console2.log("KintsugiRescue:", address(rescue));
        console2.log("block:", block.number);
    }
}

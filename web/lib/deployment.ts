import { parseDeployment } from "@kintsugi/shared";

import deploymentJson from "../../config/deployments.testnet.json";

export const deployment = parseDeployment(deploymentJson);

# Skills Guide

Use these skills when extending or operating this POC.

## Terraform and AWS EKS

You should be able to:

- Create and update AWS VPC resources.
- Deploy EKS using Terraform modules.
- Understand EKS version compatibility and managed add-ons.
- Configure kubectl with `aws eks update-kubeconfig`.
- Troubleshoot nodes, security groups, subnets, and IAM permissions.

Key files:

- `terraform/environments/dev/main.tf`
- `terraform/environments/dev/variables.tf`
- `terraform/modules/vpc`
- `terraform/modules/eks`

## Kubernetes and Helm

You should be able to:

- Package workloads as Helm charts.
- Deploy StatefulSets with persistent storage.
- Configure services, ports, and resource requests.
- Troubleshoot pods, PVCs, events, and logs.

Key files:

- `helm/bsc-node/Chart.yaml`
- `helm/bsc-node/values.yaml`
- `helm/bsc-node/templates`

## Blockchain Node Operations

You should be able to:

- Run a BNB Smart Chain node in Kubernetes.
- Check peer count and sync status through JSON-RPC.
- Monitor disk, CPU, memory, and RPC latency.
- Understand why persistent storage matters for blockchain nodes.

Useful RPC methods:

- `net_peerCount`
- `eth_syncing`
- `eth_blockNumber`

## Monitoring

You should be able to:

- Install kube-prometheus-stack.
- Use Prometheus targets and queries.
- Import Grafana dashboards.
- Configure Alertmanager routing for production.
- Write PrometheusRule alerts.

Key files:

- `monitoring/kube-prometheus-stack-values.yaml`
- `monitoring/blockchain-alerts.yaml`
- `monitoring/grafana-dashboard-blockchain-node.json`

## Solidity and Hardhat

You should be able to:

- Compile Solidity contracts.
- Write a basic Hardhat deployment script.
- Deploy to BNB Smart Chain Testnet.
- Manage RPC URLs and private keys through environment variables.
- Add contract tests before deployment.

Key files:

- `hardhat/contracts/DemoToken.sol`
- `hardhat/hardhat.config.js`
- `hardhat/scripts/deploy.js`
- `hardhat/test/DemoToken.js`

## Frontend Web3

You should be able to:

- Connect MetaMask from React.
- Read wallet address and chain ID.
- Add or switch to BNB Smart Chain Testnet.
- Call read-only contract methods with ethers.

Key files:

- `frontend/src/App.jsx`
- `frontend/src/styles.css`
- `frontend/.env.example`

## CI/CD and Security

You should be able to:

- Run Terraform validation in GitHub Actions.
- Run Checkov, tfsec, and Trivy.
- Compile and test contracts in CI.
- Deploy contracts from GitHub Actions using secrets.
- Build the frontend in CI.

Key files:

- `.github/workflows/terraform-security.yml`
- `.github/workflows/contract-deploy.yml`
- `.github/workflows/frontend.yml`

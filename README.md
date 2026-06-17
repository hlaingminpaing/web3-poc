# Web3 DevOps POC

End-to-end Web3 infrastructure proof of concept:

- AWS VPC and EKS with Terraform
- BNB Smart Chain full node on Kubernetes with Helm
- Prometheus, Grafana, and Alertmanager monitoring
- Demo Solidity contract deployed with Hardhat
- React Web3 app using MetaMask and ethers
- GitHub Actions for Terraform checks, security scans, and contract deployment

This project is intentionally a POC scaffold. Review capacity, storage class, RPC exposure, IAM, and secrets management before using it in production.

## Compatibility Notes

As of June 17, 2026, Amazon EKS lists Kubernetes `1.35` in standard support. This repo defaults to EKS `1.35` and uses EKS managed add-ons with `most_recent = true` so CoreDNS, kube-proxy, VPC CNI, EBS CSI, and Pod Identity Agent resolve to compatible builds during `terraform apply`.

Reference: AWS EKS Kubernetes version lifecycle docs list `1.35` as available in standard support, released on Amazon EKS on January 27, 2026, with standard support ending March 27, 2027.

## Repository Layout

```text
.
├── terraform/
│   ├── modules/
│   │   ├── vpc/
│   │   ├── eks/
│   │   └── monitoring/
│   └── environments/dev/
├── helm/
│   └── bsc-node/
├── monitoring/
├── hardhat/
│   └── contracts/
│       └── DemoToken.sol
├── frontend/
└── .github/workflows/
```

## Phase 1: Build EKS Using Terraform

### Prerequisites

Install and configure:

- AWS CLI v2
- Terraform 1.6 or newer
- kubectl
- helm
- An AWS IAM identity with permissions for VPC, EKS, IAM, EC2, CloudWatch, and EBS CSI resources

Configure AWS credentials:

```powershell
aws configure
aws sts get-caller-identity
```

Review the environment defaults:

```powershell
cd terraform/environments/dev
terraform fmt -recursive ../..
terraform init
terraform validate
terraform plan
```

Deploy:

```powershell
cd terraform/environments/dev
terraform apply
```

Configure kubectl:

```powershell
aws eks update-kubeconfig --region ap-southeast-1 --name web3-devops-poc
kubectl get nodes
kubectl get pods -A
```

Expected result:

- EKS control plane on Kubernetes `1.35`
- Managed node group for blockchain workloads
- EBS CSI driver add-on installed
- Private and public subnets tagged for Kubernetes load balancers

Useful checks:

```powershell
aws eks describe-cluster --name web3-devops-poc --query "cluster.version"
aws eks describe-addon-versions --kubernetes-version 1.35 --addon-name aws-ebs-csi-driver
kubectl get storageclass
```

Interview answer:

> Built Kubernetes infrastructure on AWS using Terraform modules.

## Phase 2: Deploy BNB Chain Full Node

The Helm chart runs one BNB Smart Chain node as a StatefulSet with a 500Gi EBS-backed persistent volume.

The chart creates a `gp3` StorageClass by default:

```yaml
provisioner: ebs.csi.aws.com
volumeBindingMode: WaitForFirstConsumer
reclaimPolicy: Retain
```

The StatefulSet creates its own PVC through `volumeClaimTemplates`; you do not need to manually create a PVC unless you want to manage storage outside Helm.

Review values:

```powershell
Get-Content helm/bsc-node/values.yaml
```

Render before deployment:

```powershell
helm lint helm/bsc-node
helm template bsc-node helm/bsc-node
```

Deploy:

```powershell
helm upgrade --install bsc-node ./helm/bsc-node --namespace blockchain --create-namespace
kubectl -n blockchain logs statefulset/bsc-node
kubectl -n blockchain port-forward svc/bsc-node-rpc 8545:8545
```

If you see this error:

```text
no matches for kind "ServiceMonitor" in version "monitoring.coreos.com/v1"
ensure CRDs are installed first
```

It means the Prometheus Operator CRDs are not installed yet. You have two valid options:

Option 1: install monitoring first, then install or upgrade the BSC node chart.

```powershell
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack --namespace monitoring --create-namespace -f monitoring/kube-prometheus-stack-values.yaml
helm upgrade --install bsc-node ./helm/bsc-node --namespace blockchain --create-namespace
```

Option 2: install the BSC node without ServiceMonitor, then enable monitoring later.

```powershell
helm upgrade --install bsc-node ./helm/bsc-node --namespace blockchain --create-namespace --set metrics.serviceMonitor.enabled=false
```

The chart now also skips `ServiceMonitor` automatically when the CRD is missing.

Verify pod, PVC, and logs:

```powershell
kubectl -n blockchain get pods
kubectl -n blockchain get pvc
kubectl get storageclass
kubectl -n blockchain describe pod -l app.kubernetes.io/name=bsc-node
kubectl -n blockchain logs statefulset/bsc-node -f
```

If the pod logs show:

```text
cat: can't open '/bsc/config/config.toml': No such file or directory
```

The image default entrypoint is looking for a config file path that this POC chart does not use. The chart overrides the container command to run `geth` directly. Apply the latest chart:

```powershell
helm upgrade --install bsc-node ./helm/bsc-node --namespace blockchain --create-namespace
kubectl -n blockchain rollout restart statefulset/bsc-node
kubectl -n blockchain logs statefulset/bsc-node -f
```

If the pod logs show:

```text
Fatal: Failed to create the protocol stack: mkdir /data/geth: permission denied
```

The EBS volume mounted successfully, but the BSC container user cannot write to `/data`. The chart includes an init container named `volume-permissions` that runs `chown` on `/data` before the BSC container starts.

Apply the latest chart:

```powershell
helm upgrade --install bsc-node ./helm/bsc-node --namespace blockchain --create-namespace
kubectl -n blockchain delete pod bsc-node-bsc-node-0
kubectl -n blockchain logs bsc-node-bsc-node-0 -c volume-permissions
kubectl -n blockchain logs bsc-node-bsc-node-0 -c bsc -f
```

If your cluster security policy blocks root init containers, disable the init container and run the BSC container as root for a quick POC test:

```powershell
helm upgrade --install bsc-node ./helm/bsc-node --namespace blockchain --create-namespace --set volumePermissions.enabled=false --set securityContext.runAsUser=0 --set securityContext.runAsGroup=0
```

If scheduling says `pod has unbound immediate PersistentVolumeClaims`, check:

```powershell
kubectl get storageclass
kubectl -n blockchain describe pvc
kubectl -n kube-system get pods -l app.kubernetes.io/name=aws-ebs-csi-driver
aws eks describe-addon --cluster-name web3-devops-poc --addon-name aws-ebs-csi-driver --query "addon.status"
```

Common fixes:

```powershell
helm upgrade --install bsc-node ./helm/bsc-node --namespace blockchain --create-namespace
kubectl -n blockchain delete pod -l app.kubernetes.io/name=bsc-node
```

If your cluster already has a `gp3` StorageClass managed elsewhere, disable the chart-created StorageClass:

```powershell
helm upgrade --install bsc-node ./helm/bsc-node --namespace blockchain --create-namespace --set storageClass.create=false
```

RPC checks:

```powershell
curl -Method Post http://localhost:8545 -ContentType "application/json" -Body '{"jsonrpc":"2.0","method":"net_peerCount","params":[],"id":1}'
curl -Method Post http://localhost:8545 -ContentType "application/json" -Body '{"jsonrpc":"2.0","method":"eth_syncing","params":[],"id":2}'
```

Operational notes:

- Keep RPC as `ClusterIP` for the POC. Expose it through an internal ingress, VPN, or bastion for real environments.
- Increase storage beyond 500Gi for longer retention or mainnet-grade usage.
- Full sync can take significant time and I/O. Watch disk, CPU, memory, peer count, and sync height.

Interview answer:

> Operated blockchain nodes on Kubernetes and implemented persistent storage.

## Phase 3: Monitoring

Install kube-prometheus-stack:

```powershell
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack --namespace monitoring --create-namespace -f monitoring/kube-prometheus-stack-values.yaml
```

Apply blockchain alerts:

```powershell
kubectl apply -f monitoring/blockchain-alerts.yaml
```

Load Grafana locally:

```powershell
kubectl -n monitoring port-forward svc/monitoring-grafana 3000:80
```

Open `http://localhost:3000`.

Default POC credentials:

- User: `admin`
- Password: `changeme-in-production`

Load the dashboard JSON from:

```text
monitoring/grafana-dashboard-blockchain-node.json
```

Monitoring targets:

- Node sync status
- Peer count
- Disk usage
- RPC latency

Prometheus checks:

```powershell
kubectl -n monitoring get pods
kubectl -n monitoring get servicemonitor
kubectl -n monitoring get prometheusrule
kubectl -n monitoring port-forward svc/monitoring-kube-prometheus-prometheus 9090:9090
```

Open `http://localhost:9090/targets` and confirm the BSC node target is discovered.

Alertmanager:

```powershell
kubectl -n monitoring port-forward svc/monitoring-kube-prometheus-alertmanager 9093:9093
```

Open `http://localhost:9093` to inspect active alerts.

Interview answer:

> Built monitoring and alerting for blockchain infrastructure.

## Phase 4: Smart Contract

The contract is in `hardhat/contracts/DemoToken.sol` and is intentionally tiny so the DevOps workflow stays clear:

```solidity
contract DemoToken {
    string public name = "DevOpsToken";

    function hello() public pure returns (string memory) {
        return "Hello Binance";
    }
}
```

Install dependencies:

```powershell
cd hardhat
npm install
copy .env.example .env
```

Edit `.env`:

```text
BSC_TESTNET_RPC_URL=https://data-seed-prebsc-1-s1.bnbchain.org:8545
PRIVATE_KEY=your-testnet-wallet-private-key
```

Compile and test:

```powershell
npm run compile
npm run test
```

Deploy:

```powershell
npm run deploy:bsc-testnet
```

Required `.env` values:

- `BSC_TESTNET_RPC_URL`
- `PRIVATE_KEY`

### Create BSC Testnet RPC URL and Private Key

Use a testnet-only wallet. Do not use your main wallet private key.

Create `BSC_TESTNET_RPC_URL`:

```text
https://data-seed-prebsc-1-s1.bnbchain.org:8545
```

Create a MetaMask deployer wallet:

1. Open MetaMask.
2. Select the account menu.
3. Click `Add account` or `Create account`.
4. Name it `BSC Testnet Deployer`.
5. Open `Account details`.
6. Click `Show private key`.
7. Enter your MetaMask password.
8. Copy the private key.

Create the local Hardhat environment file:

```powershell
cd hardhat
copy .env.example .env
```

Update `hardhat/.env`:

```env
BSC_TESTNET_RPC_URL=https://data-seed-prebsc-1-s1.bnbchain.org:8545
PRIVATE_KEY=0xyour_testnet_private_key
```

`PRIVATE_KEY` must be the private key for a testnet deployer wallet. It can include `0x`; the Hardhat config also normalizes keys that do not include it. Do not use the wallet address here.

Fund the deployer wallet with testnet tBNB:

```text
https://testnet.bnbchain.org/faucet-smart
```

Security rules:

- Use a new testnet-only wallet.
- Never commit `.env`.
- Never paste private keys into chat, tickets, logs, or README files.
- Keep only small testnet funds in this wallet.

Deploy after funding:

```powershell
cd hardhat
npm install
npm run compile
npm run deploy:bsc-testnet
```

Interview answer:

> Developed and deployed smart contracts to BNB Chain Testnet.

## Phase 5: CI/CD

GitHub Actions workflows:

- `.github/workflows/terraform-security.yml`
- `.github/workflows/contract-deploy.yml`
- `.github/workflows/frontend.yml`

Repository secrets for contract deployment:

- `BSC_TESTNET_RPC_URL`
- `PRIVATE_KEY`

CI/CD flow:

```text
git push
  -> Terraform fmt and validate
  -> Checkov scan
  -> tfsec scan
  -> Trivy config scan
  -> Hardhat compile
  -> Hardhat test
  -> Deploy DemoToken to BNB Testnet
  -> Frontend build
```

Recommended branch flow:

1. Open a pull request for infrastructure, contract, or frontend changes.
2. Let Terraform/security/frontend checks run on the PR.
3. Merge to `main`.
4. Contract workflow deploys to BNB Testnet when contract or Hardhat files change.

For production, add:

- GitHub Environments with manual approval before deploy
- OIDC-based AWS role assumption instead of static AWS credentials
- Separate dev/stage/prod Terraform environments
- Contract verification on BscScan
- Deployment address artifact upload

Interview answer:

> Automated smart contract deployments using GitHub Actions.

## Phase 6: Simple Web3 App

Install:

```powershell
cd frontend
npm install
copy .env.example .env
```

Set the contract address from the Hardhat deploy output:

```text
VITE_CONTRACT_ADDRESS=0xYourDeployedContract
```

Run locally:

```powershell
npm run dev
```

Update `VITE_CONTRACT_ADDRESS` after deploying the contract.

### Run Frontend From WSL

If your repo is opened from WSL, run the frontend from a WSL terminal:

```bash
cd /mnt/d/Code/web3-poc/frontend
npm install
cp .env.example .env
npm run dev
```

Vite is configured with `--host 0.0.0.0`, so it works from both WSL and Windows browsers.

Open the URL printed by Vite, usually:

```text
http://localhost:5173
```

If `localhost` does not work from Windows, get the WSL IP:

```bash
hostname -I
```

Then open:

```text
http://WSL_IP_ADDRESS:5173
```

Do not open `frontend/index.html` directly in the browser. Vite must serve the app.

If the browser is blank:

1. Confirm the dev server is running:

   ```bash
   npm run dev
   ```

2. Open browser developer tools and check the Console tab.
3. Confirm dependencies are installed:

   ```bash
   npm install
   ```

4. Confirm `.env` exists:

   ```bash
   cat .env
   ```

5. If contract is not deployed yet, keep the placeholder address. The UI should still load; only the `hello()` call will show a missing contract message.

If `npm install` fails with `ERESOLVE unable to resolve dependency tree`, clean the partial install and retry:

```bash
cd /mnt/d/Code/web3-poc/frontend
rm -rf node_modules package-lock.json
npm install
npm run dev
```

If `vite` is not recognized, dependencies did not install successfully. Fix the `npm install` error first, then run `npm run dev` again.

Frontend functions:

- Connect MetaMask
- Show wallet address
- Add or switch to BNB Smart Chain Testnet
- Call `hello()`
- Display contract response

Build check:

```powershell
npm run build
```

Interview answer:

> Built a frontend interacting with deployed smart contracts through MetaMask.

## Phase 7: Security

Local examples:

```powershell
checkov -d terraform
tfsec terraform
trivy config .
trivy image ghcr.io/bnb-chain/bsc:latest
```

CI pipeline includes Terraform scanning and container image scanning.

## Cleanup

Delete Kubernetes workloads first:

```powershell
helm uninstall bsc-node -n blockchain
helm uninstall monitoring -n monitoring
kubectl delete namespace blockchain monitoring
```

Destroy cloud infrastructure:

```powershell
cd terraform/environments/dev
terraform destroy
```

Check for remaining AWS resources:

```powershell
aws eks list-clusters
aws ec2 describe-volumes --filters Name=tag:kubernetes.io/created-for/pvc/name,Values=*
```

## Common Troubleshooting

If nodes are not ready:

```powershell
kubectl describe nodes
kubectl get pods -n kube-system
```

If PVCs are pending:

```powershell
kubectl describe pvc -n blockchain
kubectl get storageclass
kubectl get pods -n kube-system | Select-String ebs
```

If the EBS CSI add-on is stuck in `CREATING` during Terraform:

```powershell
aws eks describe-addon --cluster-name web3-devops-poc --addon-name aws-ebs-csi-driver
kubectl -n kube-system get pods -l app.kubernetes.io/name=aws-ebs-csi-driver
kubectl -n kube-system describe pods -l app.kubernetes.io/name=aws-ebs-csi-driver
kubectl -n kube-system logs -l app.kubernetes.io/name=aws-ebs-csi-driver --all-containers --tail=100
```

This repo configures EBS CSI with EKS Pod Identity and the AWS managed `AmazonEBSCSIDriverPolicy`. If Terraform timed out but AWS later shows the add-on as `ACTIVE`, run:

```powershell
cd terraform/environments/dev
terraform plan
terraform apply
```

If AWS still shows the add-on as `CREATING` or `DEGRADED`, inspect the health issue:

```powershell
aws eks describe-addon --cluster-name web3-devops-poc --addon-name aws-ebs-csi-driver --query "addon.health"
```

Common causes:

- Worker nodes are not ready.
- The `eks-pod-identity-agent` add-on is not healthy.
- The EBS CSI controller pods cannot start.
- The IAM role or policy association is missing.
- The cluster version and selected add-on version are not compatible.

If the BSC node has no peers:

```powershell
kubectl -n blockchain logs statefulset/bsc-node
kubectl -n blockchain port-forward svc/bsc-node-rpc 8545:8545
curl -Method Post http://localhost:8545 -ContentType "application/json" -Body '{"jsonrpc":"2.0","method":"net_peerCount","params":[],"id":1}'
```

If Hardhat deployment fails:

- Confirm the wallet has testnet tBNB.
- Confirm `PRIVATE_KEY` does not include quotes or whitespace.
- Confirm `PRIVATE_KEY` is the private key, not the public wallet address.
- Confirm the RPC URL is reachable.
- Confirm MetaMask is using chain ID `97`, hex `0x61`.

If Hardhat shows:

```text
factory runner does not support sending transactions
```

Hardhat does not have a signer. Fix `hardhat/.env`:

```env
BSC_TESTNET_RPC_URL=https://data-seed-prebsc-1-s1.bnbchain.org:8545
PRIVATE_KEY=0xyour_testnet_private_key
```

Then run from the Hardhat directory:

```powershell
cd hardhat
npm run deploy:bsc-testnet
```

If Hardhat shows:

```text
Error HH1007: The file ... DemoToken.sol is treated as local but is outside the project
```

Keep Solidity files inside the Hardhat project:

```text
hardhat/contracts/DemoToken.sol
```

Then run:

```powershell
cd hardhat
npm run compile
npm run deploy:bsc-testnet
```

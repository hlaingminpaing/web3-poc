# Agent Guide

This repository is a Web3 DevOps POC. Agents working here should keep changes practical, reproducible, and interview-friendly.

## Goals

- Keep the project deployable in clear stages: Terraform, Helm, monitoring, Hardhat, frontend, CI/CD.
- Prefer explicit commands in docs so a beginner can follow the deployment.
- Avoid committing secrets, private keys, generated node data, Terraform state, or `node_modules`.
- Keep infrastructure defaults POC-sized but easy to scale.

## Current Architecture

```text
GitHub
  -> Terraform, Helm, contracts, frontend, workflows
AWS
  -> VPC, EKS 1.35, EBS CSI, CloudWatch
Kubernetes
  -> BSC node, Prometheus, Grafana, Alertmanager
BNB Testnet
  -> DemoToken contract and MetaMask frontend interaction
```

## Working Rules

- Read existing files before editing.
- Use Terraform modules under `terraform/modules`.
- Use `terraform/environments/dev` for the POC environment.
- Use the Helm chart under `helm/bsc-node` for BSC node changes.
- Keep smart contract source in `contracts`.
- Keep Hardhat config, scripts, and tests in `hardhat`.
- Keep frontend source in `frontend/src`.
- Keep GitHub Actions in `.github/workflows`.

## Validation Commands

Run what is available locally:

```powershell
terraform fmt -check -recursive terraform
helm lint helm/bsc-node
helm template bsc-node helm/bsc-node
cd hardhat
npm install
npm run compile
npm run test
cd ../frontend
npm install
npm run build
```

## Security Rules

- Never commit `.env` files.
- Never commit private keys or RPC credentials.
- Keep RPC services internal unless a task explicitly requires exposure.
- Prefer GitHub secrets and environments for CI/CD deployment values.
- Prefer AWS OIDC for production CI access.

## Documentation Style

- Include exact commands.
- Include expected results.
- Include troubleshooting checks.
- Keep interview answers short and outcome-focused.

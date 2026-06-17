const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();

  if (!deployer) {
    throw new Error(
      "No deployer wallet found. Set PRIVATE_KEY in hardhat/.env, then run this command from the hardhat directory."
    );
  }

  console.log(`Deploying with account: ${deployer.address}`);

  const Contract = await hre.ethers.getContractFactory("DemoToken");
  const contract = await Contract.connect(deployer).deploy();

  await contract.waitForDeployment();

  console.log(`DemoToken deployed to: ${contract.target}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

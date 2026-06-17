const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DemoToken", function () {
  it("returns the expected greeting", async function () {
    const DemoToken = await ethers.getContractFactory("DemoToken");
    const contract = await DemoToken.deploy();

    expect(await contract.hello()).to.equal("Hello Binance");
  });
});

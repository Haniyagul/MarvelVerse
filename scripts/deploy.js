const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

const REWARD_POOL_AMOUNT = hre.ethers.parseUnits("500000", 18);

async function main() {
  const { ethers, network } = hre;

  if (network.name === "mainnet") {
    throw new Error("MarvelVerse is a testnet-only educational project. Mainnet deployment is disabled.");
  }

  const signers = await ethers.getSigners();
  if (signers.length === 0) {
    throw new Error("No deployer account found. Set PRIVATE_KEY in your .env file (see .env.example).");
  }
  const deployer = signers[0];
  const chain = await ethers.provider.getNetwork();
  const ethBalance = await ethers.provider.getBalance(deployer.address);

  console.log("==============================================");
  console.log("  MARVELVERSE DEPLOYMENT");
  console.log("==============================================");
  console.log(`Network:   ${network.name} (chainId ${chain.chainId})`);
  console.log(`Deployer:  ${deployer.address}`);
  console.log(`Balance:   ${ethers.formatEther(ethBalance)} ETH\n`);

  const Token = await ethers.getContractFactory("MarvelVerseToken");
  const token = await Token.deploy(deployer.address);
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log(`MarvelVerseToken deployed to: ${tokenAddress}`);

  const NFT = await ethers.getContractFactory("MarvelHeroNFT");
  const nft = await NFT.deploy(deployer.address);
  await nft.waitForDeployment();
  const nftAddress = await nft.getAddress();
  console.log(`MarvelHeroNFT deployed to:    ${nftAddress}`);

  const MarvelVerse = await ethers.getContractFactory("MarvelVerse");
  const marvelVerse = await MarvelVerse.deploy(deployer.address, tokenAddress, nftAddress);
  await marvelVerse.waitForDeployment();
  const marvelVerseAddress = await marvelVerse.getAddress();
  console.log(`MarvelVerse deployed to:      ${marvelVerseAddress}`);

  console.log("\nConfiguring permissions...");
  await (await nft.setMinter(marvelVerseAddress)).wait();
  console.log("  NFT minter set to MarvelVerse");

  await (await token.transfer(marvelVerseAddress, REWARD_POOL_AMOUNT)).wait();
  console.log(`  Reward pool funded with ${ethers.formatUnits(REWARD_POOL_AMOUNT, 18)} MVT`);

  const deployment = {
    network: network.name,
    chainId: Number(chain.chainId),
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
    contracts: {
      MarvelVerseToken: tokenAddress,
      MarvelHeroNFT: nftAddress,
      MarvelVerse: marvelVerseAddress,
    },
  };

  const deploymentsDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(deploymentsDir, { recursive: true });
  const deploymentFile = path.join(deploymentsDir, `${network.name}.json`);
  fs.writeFileSync(deploymentFile, JSON.stringify(deployment, null, 2));
  console.log(`\nSaved deployment info to deployments/${network.name}.json`);

  updateFrontendConfig(network.name, deployment.contracts);

  console.log("\n==============================================");
  console.log(`MarvelVerseToken deployed to: ${tokenAddress}`);
  console.log(`MarvelVerse deployed to:      ${marvelVerseAddress}`);
  console.log(`MarvelHeroNFT deployed to:    ${nftAddress}`);
  console.log("==============================================");

  if (network.name === "sepolia") {
    console.log("\nView on Etherscan:");
    console.log(`  https://sepolia.etherscan.io/address/${marvelVerseAddress}`);
    console.log("\nOptional verification commands:");
    console.log(`  npx hardhat verify --network sepolia ${tokenAddress} ${deployer.address}`);
    console.log(`  npx hardhat verify --network sepolia ${nftAddress} ${deployer.address}`);
    console.log(`  npx hardhat verify --network sepolia ${marvelVerseAddress} ${deployer.address} ${tokenAddress} ${nftAddress}`);
  }
}

function updateFrontendConfig(networkName, contracts) {
  if (networkName === "hardhat") {
    console.log("(In-memory 'hardhat' network: frontend config not updated.)");
    return;
  }
  const scriptPath = path.join(__dirname, "..", "frontend", "script.js");
  if (!fs.existsSync(scriptPath)) {
    console.log("frontend/script.js not found - update CONTRACT_ADDRESSES manually.");
    return;
  }

  let source = fs.readFileSync(scriptPath, "utf8");
  const activeNetwork = networkName === "sepolia" ? "sepolia" : "localhost";

  const addressBlock = [
    "const CONTRACT_ADDRESSES = {",
    `  MarvelVerseToken: "${contracts.MarvelVerseToken}",`,
    `  MarvelVerse: "${contracts.MarvelVerse}",`,
    `  MarvelHeroNFT: "${contracts.MarvelHeroNFT}",`,
    "};",
    `const ACTIVE_NETWORK = "${activeNetwork}";`,
  ].join("\n");

  const pattern = /const CONTRACT_ADDRESSES = \{[\s\S]*?\};\s*const ACTIVE_NETWORK = "[^"]*";/;
  if (!pattern.test(source)) {
    console.log("CONTRACT_ADDRESSES block not found in frontend/script.js - update manually.");
    return;
  }
  source = source.replace(pattern, addressBlock);
  fs.writeFileSync(scriptPath, source);
  console.log(`Updated CONTRACT_ADDRESSES in frontend/script.js (ACTIVE_NETWORK = "${activeNetwork}")`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

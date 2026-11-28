const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

const MVT = (amount) => ethers.parseUnits(amount.toString(), 18);

describe("MarvelVerse", function () {
  async function deployFixture() {
    const [owner, alice, bob, mallory] = await ethers.getSigners();

    const token = await ethers.deployContract("MarvelVerseToken", [owner.address]);
    const nft = await ethers.deployContract("MarvelHeroNFT", [owner.address]);
    const marvelVerse = await ethers.deployContract("MarvelVerse", [
      owner.address,
      await token.getAddress(),
      await nft.getAddress(),
    ]);

    await nft.setMinter(await marvelVerse.getAddress());
    await token.transfer(await marvelVerse.getAddress(), MVT(500000));

    return { token, nft, marvelVerse, owner, alice, bob, mallory };
  }

  async function unfundedFixture() {
    const [owner, alice] = await ethers.getSigners();
    const token = await ethers.deployContract("MarvelVerseToken", [owner.address]);
    const nft = await ethers.deployContract("MarvelHeroNFT", [owner.address]);
    const marvelVerse = await ethers.deployContract("MarvelVerse", [
      owner.address,
      await token.getAddress(),
      await nft.getAddress(),
    ]);
    await nft.setMinter(await marvelVerse.getAddress());
    return { token, nft, marvelVerse, owner, alice };
  }

  describe("MarvelVerseToken (ERC-20)", function () {
    it("has the correct name, symbol and decimals", async function () {
      const { token } = await loadFixture(deployFixture);
      expect(await token.name()).to.equal("MarvelVerse Token");
      expect(await token.symbol()).to.equal("MVT");
      expect(await token.decimals()).to.equal(18);
    });

    it("mints the 1,000,000 MVT initial supply to the owner", async function () {
      const { token, marvelVerse, owner } = await loadFixture(deployFixture);
      expect(await token.totalSupply()).to.equal(MVT(1000000));
      expect(await token.balanceOf(owner.address)).to.equal(MVT(500000));
      expect(await token.balanceOf(await marvelVerse.getAddress())).to.equal(MVT(500000));
    });

    it("transfers tokens and emits Transfer + TokenTransferred", async function () {
      const { token, owner, alice } = await loadFixture(deployFixture);
      await expect(token.transfer(alice.address, MVT(250)))
        .to.emit(token, "Transfer")
        .withArgs(owner.address, alice.address, MVT(250))
        .and.to.emit(token, "TokenTransferred")
        .withArgs(owner.address, alice.address, MVT(250), anyValue);
      expect(await token.balanceOf(alice.address)).to.equal(MVT(250));
    });

    it("reverts a transfer larger than the balance", async function () {
      const { token, alice, bob } = await loadFixture(deployFixture);
      await expect(token.connect(alice).transfer(bob.address, MVT(1)))
        .to.be.revertedWithCustomError(token, "ERC20InsufficientBalance");
    });

    it("reverts a transfer to the zero address", async function () {
      const { token } = await loadFixture(deployFixture);
      await expect(token.transfer(ethers.ZeroAddress, MVT(1)))
        .to.be.revertedWithCustomError(token, "ERC20InvalidReceiver");
    });

    it("token balance can be read through the main contract", async function () {
      const { token, marvelVerse, owner } = await loadFixture(deployFixture);
      expect(await marvelVerse.tokenBalanceOf(owner.address)).to.equal(await token.balanceOf(owner.address));
    });
  });

  describe("Missions", function () {
    it("is deployed with the 4 default missions", async function () {
      const { marvelVerse } = await loadFixture(deployFixture);
      expect(await marvelVerse.missionCount()).to.equal(4);
      const missions = await marvelVerse.getAllMissions();
      expect(missions[0].name).to.equal("Stark Protocol");
      expect(missions[0].reward).to.equal(MVT(100));
      expect(missions[1].name).to.equal("Web Warrior");
      expect(missions[1].reward).to.equal(MVT(150));
      expect(missions[2].name).to.equal("Gamma Challenge");
      expect(missions[2].reward).to.equal(MVT(200));
      expect(missions[3].name).to.equal("Shield Defense");
      expect(missions[3].reward).to.equal(MVT(250));
    });

    it("completes a mission, records points and emits MissionCompleted", async function () {
      const { marvelVerse, alice } = await loadFixture(deployFixture);
      await expect(marvelVerse.connect(alice).completeMission(0))
        .to.emit(marvelVerse, "MissionCompleted")
        .withArgs(alice.address, 0, MVT(100), 100);

      expect(await marvelVerse.missionCompleted(alice.address, 0)).to.equal(true);
      const player = await marvelVerse.getPlayer(alice.address);
      expect(player.points).to.equal(100);
      expect(player.missionsCompleted).to.equal(1);
      expect(await marvelVerse.totalPendingRewards()).to.equal(MVT(100));
      expect(await marvelVerse.getPlayerCount()).to.equal(1);
    });

    it("claims the reward, transfers MVT and emits RewardClaimed", async function () {
      const { token, marvelVerse, alice } = await loadFixture(deployFixture);
      await marvelVerse.connect(alice).completeMission(1);
      await expect(marvelVerse.connect(alice).claimReward(1))
        .to.emit(marvelVerse, "RewardClaimed")
        .withArgs(alice.address, 1, MVT(150));

      expect(await token.balanceOf(alice.address)).to.equal(MVT(150));
      const player = await marvelVerse.getPlayer(alice.address);
      expect(player.rewardsEarned).to.equal(MVT(150));
      expect(await marvelVerse.totalPendingRewards()).to.equal(0);
      expect(await marvelVerse.totalRewardsPaid()).to.equal(MVT(150));
    });

    it("prevents completing the same mission twice", async function () {
      const { marvelVerse, alice } = await loadFixture(deployFixture);
      await marvelVerse.connect(alice).completeMission(0);
      await expect(marvelVerse.connect(alice).completeMission(0))
        .to.be.revertedWith("MarvelVerse: mission already completed");
    });

    it("prevents claiming the same reward twice", async function () {
      const { marvelVerse, alice } = await loadFixture(deployFixture);
      await marvelVerse.connect(alice).completeMission(2);
      await marvelVerse.connect(alice).claimReward(2);
      await expect(marvelVerse.connect(alice).claimReward(2))
        .to.be.revertedWith("MarvelVerse: reward already claimed");
    });

    it("prevents claiming a reward before completing the mission", async function () {
      const { marvelVerse, alice } = await loadFixture(deployFixture);
      await expect(marvelVerse.connect(alice).claimReward(0))
        .to.be.revertedWith("MarvelVerse: complete the mission first");
    });

    it("allows different wallets to complete the same mission", async function () {
      const { marvelVerse, alice, bob } = await loadFixture(deployFixture);
      await marvelVerse.connect(alice).completeMission(0);
      await expect(marvelVerse.connect(bob).completeMission(0)).to.emit(marvelVerse, "MissionCompleted");
    });

    it("reverts for a mission that does not exist", async function () {
      const { marvelVerse, alice } = await loadFixture(deployFixture);
      await expect(marvelVerse.connect(alice).completeMission(99))
        .to.be.revertedWith("MarvelVerse: mission does not exist");
    });

    it("reverts when the reward pool has insufficient balance", async function () {
      const { marvelVerse, alice } = await loadFixture(unfundedFixture);
      await expect(marvelVerse.connect(alice).completeMission(0))
        .to.be.revertedWith("MarvelVerse: reward pool too low");
    });

    it("reverts for an inactive mission", async function () {
      const { marvelVerse, alice } = await loadFixture(deployFixture);
      await marvelVerse.updateMission(0, MVT(100), 100, false);
      await expect(marvelVerse.connect(alice).completeMission(0))
        .to.be.revertedWith("MarvelVerse: mission is not active");
    });

    it("pays the reward locked at completion even if the owner changes it later", async function () {
      const { token, marvelVerse, alice } = await loadFixture(deployFixture);
      await marvelVerse.connect(alice).completeMission(0);
      await marvelVerse.updateMission(0, MVT(999), 100, true);
      await marvelVerse.connect(alice).claimReward(0);
      expect(await token.balanceOf(alice.address)).to.equal(MVT(100));
    });

    it("returns per-user mission status", async function () {
      const { marvelVerse, alice } = await loadFixture(deployFixture);
      await marvelVerse.connect(alice).completeMission(0);
      await marvelVerse.connect(alice).completeMission(3);
      await marvelVerse.connect(alice).claimReward(3);
      const [completed, claimed] = await marvelVerse.getUserMissionStatus(alice.address);
      expect(completed).to.deep.equal([true, false, false, true]);
      expect(claimed).to.deep.equal([false, false, false, true]);
    });
  });

  describe("Leaderboard", function () {
    it("tracks points, missions and rewards for every player", async function () {
      const { marvelVerse, alice, bob } = await loadFixture(deployFixture);
      await marvelVerse.connect(alice).completeMission(0);
      await marvelVerse.connect(alice).claimReward(0);
      await marvelVerse.connect(bob).completeMission(3);

      const board = await marvelVerse.getLeaderboard();
      expect(board.length).to.equal(2);
      expect(board[0].wallet).to.equal(alice.address);
      expect(board[0].points).to.equal(100);
      expect(board[0].rewardsEarned).to.equal(MVT(100));
      expect(board[1].wallet).to.equal(bob.address);
      expect(board[1].points).to.equal(250);
      expect(board[1].missionsCompleted).to.equal(1);
    });
  });

  describe("Hero NFTs (ERC-721)", function () {
    it("has the correct collection name, symbol and catalogue", async function () {
      const { nft } = await loadFixture(deployFixture);
      expect(await nft.name()).to.equal("MarvelVerse Heroes");
      expect(await nft.symbol()).to.equal("MVH");
      expect(await nft.heroTypeCount()).to.equal(5);
      const iron = await nft.getHeroType(2);
      expect(iron.name).to.equal("Iron Guardian");
      expect(iron.price).to.equal(MVT(200));
    });

    it("mints a hero by paying MVT and emits HeroMinted", async function () {
      const { token, nft, marvelVerse, alice } = await loadFixture(deployFixture);
      await marvelVerse.connect(alice).completeMission(0);
      await marvelVerse.connect(alice).claimReward(0);
      await token.connect(alice).approve(await marvelVerse.getAddress(), MVT(50));

      const poolBefore = await marvelVerse.rewardPoolBalance();
      await expect(marvelVerse.connect(alice).mintHero(0))
        .to.emit(marvelVerse, "HeroMinted")
        .withArgs(alice.address, 1, 0, MVT(50))
        .and.to.emit(nft, "HeroMinted");

      expect(await nft.ownerOf(1)).to.equal(alice.address);
      expect(await nft.balanceOf(alice.address)).to.equal(1);
      expect(await nft.totalMinted()).to.equal(1);
      expect(await token.balanceOf(alice.address)).to.equal(MVT(50));
      expect(await marvelVerse.rewardPoolBalance()).to.equal(poolBefore + MVT(50));
      expect(await nft.tokensOfOwner(alice.address)).to.deep.equal([1n]);

      const player = await marvelVerse.getPlayer(alice.address);
      expect(player.heroesMinted).to.equal(1);
      expect(player.points).to.equal(125);

      const heroToken = await nft.getHeroToken(1);
      expect(heroToken.powerLevel).to.be.gte(40);
      expect(heroToken.powerLevel).to.be.lte(49);
    });

    it("generates valid on-chain metadata with all attributes", async function () {
      const { token, nft, marvelVerse, owner } = await loadFixture(deployFixture);
      await token.approve(await marvelVerse.getAddress(), MVT(400));
      await marvelVerse.mintHero(4);

      const uri = await nft.tokenURI(1);
      expect(uri.startsWith("data:application/json;base64,")).to.equal(true);
      const json = JSON.parse(Buffer.from(uri.split(",")[1], "base64").toString("utf8"));
      expect(json.name).to.equal("Thunder Warrior #1");
      expect(json.image.startsWith("data:image/svg+xml;base64,")).to.equal(true);
      const traits = json.attributes.map((a) => a.trait_type);
      expect(traits).to.deep.equal(["Hero Class", "Power Level", "Rarity", "Origin", "Element"]);
      expect(json.attributes[2].value).to.equal("Legendary");
      const svg = Buffer.from(json.image.split(",")[1], "base64").toString("utf8");
      expect(svg).to.contain("<svg");
      expect(svg).to.contain("Thunder Warrior");
      expect(await nft.ownerOf(1)).to.equal(owner.address);
    });

    it("reverts minting without enough MVT", async function () {
      const { token, marvelVerse, alice } = await loadFixture(deployFixture);
      await token.connect(alice).approve(await marvelVerse.getAddress(), MVT(400));
      await expect(marvelVerse.connect(alice).mintHero(4))
        .to.be.revertedWith("MarvelVerse: insufficient MVT balance");
    });

    it("reverts minting without approval", async function () {
      const { marvelVerse } = await loadFixture(deployFixture);
      await expect(marvelVerse.mintHero(0)).to.be.revertedWith("MarvelVerse: approve MVT first");
    });

    it("reverts minting a hero type that does not exist", async function () {
      const { marvelVerse } = await loadFixture(deployFixture);
      await expect(marvelVerse.mintHero(42)).to.be.revertedWith("MVH: hero type does not exist");
    });

    it("blocks direct minting by anyone except the MarvelVerse contract", async function () {
      const { nft, owner, mallory } = await loadFixture(deployFixture);
      await expect(nft.connect(mallory).mintHero(mallory.address, 0))
        .to.be.revertedWith("MVH: caller is not the minter");
      await expect(nft.connect(owner).mintHero(owner.address, 0))
        .to.be.revertedWith("MVH: caller is not the minter");
    });
  });

  describe("Access control & admin", function () {
    it("blocks non-owners from adding or updating missions", async function () {
      const { marvelVerse, mallory } = await loadFixture(deployFixture);
      await expect(marvelVerse.connect(mallory).addMission("Hack", "x", 1, MVT(1), 1))
        .to.be.revertedWithCustomError(marvelVerse, "OwnableUnauthorizedAccount")
        .withArgs(mallory.address);
      await expect(marvelVerse.connect(mallory).updateMission(0, MVT(9999), 1, true))
        .to.be.revertedWithCustomError(marvelVerse, "OwnableUnauthorizedAccount");
    });

    it("blocks non-owners from withdrawing or funding the pool", async function () {
      const { marvelVerse, mallory } = await loadFixture(deployFixture);
      await expect(marvelVerse.connect(mallory).withdrawSurplus(mallory.address, MVT(1)))
        .to.be.revertedWithCustomError(marvelVerse, "OwnableUnauthorizedAccount");
      await expect(marvelVerse.connect(mallory).fundRewards(MVT(1)))
        .to.be.revertedWithCustomError(marvelVerse, "OwnableUnauthorizedAccount");
    });

    it("blocks non-owners from changing the NFT minter", async function () {
      const { nft, mallory } = await loadFixture(deployFixture);
      await expect(nft.connect(mallory).setMinter(mallory.address))
        .to.be.revertedWithCustomError(nft, "OwnableUnauthorizedAccount");
    });

    it("lets the owner add a new mission", async function () {
      const { marvelVerse } = await loadFixture(deployFixture);
      await expect(marvelVerse.addMission("Cosmic Patrol", "Guard the outer rim.", 2, MVT(120), 120))
        .to.emit(marvelVerse, "MissionAdded")
        .withArgs(4, "Cosmic Patrol", MVT(120), 120);
      expect(await marvelVerse.missionCount()).to.equal(5);
    });

    it("rejects invalid mission configuration", async function () {
      const { marvelVerse } = await loadFixture(deployFixture);
      await expect(marvelVerse.addMission("Zero", "x", 1, 0, 1)).to.be.revertedWith("MarvelVerse: reward must be > 0");
      await expect(marvelVerse.addMission("Bad", "x", 9, MVT(1), 1)).to.be.revertedWith("MarvelVerse: invalid difficulty");
    });

    it("lets the owner fund the reward pool", async function () {
      const { token, marvelVerse } = await loadFixture(deployFixture);
      await token.approve(await marvelVerse.getAddress(), MVT(1000));
      await expect(marvelVerse.fundRewards(MVT(1000))).to.emit(marvelVerse, "RewardsFunded");
      expect(await marvelVerse.rewardPoolBalance()).to.equal(MVT(501000));
    });

    it("never lets the owner withdraw tokens reserved for pending rewards", async function () {
      const { marvelVerse, owner, alice } = await loadFixture(deployFixture);
      await marvelVerse.connect(alice).completeMission(3);
      await expect(marvelVerse.withdrawSurplus(owner.address, MVT(500000)))
        .to.be.revertedWith("MarvelVerse: amount exceeds surplus");
      await expect(marvelVerse.withdrawSurplus(owner.address, MVT(499750)))
        .to.emit(marvelVerse, "SurplusWithdrawn");
      await expect(marvelVerse.connect(alice).claimReward(3)).to.emit(marvelVerse, "RewardClaimed");
    });

    it("rejects zero-address configuration", async function () {
      const { nft, marvelVerse, owner } = await loadFixture(deployFixture);
      await expect(nft.setMinter(ethers.ZeroAddress)).to.be.revertedWith("MVH: invalid minter");
      await expect(marvelVerse.withdrawSurplus(ethers.ZeroAddress, MVT(1))).to.be.revertedWith("MarvelVerse: invalid address");
      await expect(
        ethers.deployContract("MarvelVerse", [owner.address, ethers.ZeroAddress, await nft.getAddress()])
      ).to.be.revertedWith("MarvelVerse: invalid address");
    });
  });
});

pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IMarvelHeroNFT {
    function mintHero(address to, uint256 heroTypeId) external returns (uint256);
    function heroPrice(uint256 heroTypeId) external view returns (uint256);
}

contract MarvelVerse is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Mission {
        string name;
        string description;
        uint8 difficulty;
        uint256 reward;
        uint256 points;
        bool active;
    }

    struct Player {
        uint256 points;
        uint256 missionsCompleted;
        uint256 rewardsEarned;
        uint256 heroesMinted;
        bool registered;
    }

    struct LeaderboardEntry {
        address wallet;
        uint256 points;
        uint256 missionsCompleted;
        uint256 rewardsEarned;
        uint256 heroesMinted;
    }

    IERC20 public immutable mvtToken;
    IMarvelHeroNFT public immutable heroNFT;

    uint256 public constant HERO_MINT_POINTS = 25;

    Mission[] private _missions;

    mapping(address => mapping(uint256 => bool)) public missionCompleted;
    mapping(address => mapping(uint256 => bool)) public rewardClaimed;
    mapping(address => mapping(uint256 => uint256)) public lockedReward;

    mapping(address => Player) public players;
    address[] private _playerList;

    uint256 public totalPendingRewards;
    uint256 public totalRewardsPaid;

    event MissionAdded(uint256 indexed missionId, string name, uint256 reward, uint256 points);
    event MissionUpdated(uint256 indexed missionId, uint256 reward, uint256 points, bool active);
    event MissionCompleted(address indexed player, uint256 indexed missionId, uint256 reward, uint256 points);
    event RewardClaimed(address indexed player, uint256 indexed missionId, uint256 amount);
    event HeroMinted(address indexed player, uint256 indexed tokenId, uint256 indexed heroTypeId, uint256 price);
    event RewardsFunded(address indexed funder, uint256 amount);
    event SurplusWithdrawn(address indexed to, uint256 amount);
    event PlayerRegistered(address indexed player);

    modifier missionExists(uint256 missionId) {
        require(missionId < _missions.length, "MarvelVerse: mission does not exist");
        _;
    }

    constructor(address initialOwner, address tokenAddress, address nftAddress) Ownable(initialOwner) {
        require(tokenAddress != address(0) && nftAddress != address(0), "MarvelVerse: invalid address");
        mvtToken = IERC20(tokenAddress);
        heroNFT = IMarvelHeroNFT(nftAddress);

        _addMission("Stark Protocol", "Activate the decentralized defense network.", 1, 100 ether, 100);
        _addMission("Web Warrior", "Complete the Web3 connectivity challenge.", 2, 150 ether, 150);
        _addMission("Gamma Challenge", "Survive the high-energy blockchain challenge.", 3, 200 ether, 200);
        _addMission("Shield Defense", "Protect the MarvelVerse network.", 4, 250 ether, 250);
    }

    function completeMission(uint256 missionId) external nonReentrant missionExists(missionId) {
        Mission storage mission = _missions[missionId];
        require(mission.active, "MarvelVerse: mission is not active");
        require(!missionCompleted[msg.sender][missionId], "MarvelVerse: mission already completed");
        require(
            rewardPoolBalance() >= totalPendingRewards + mission.reward,
            "MarvelVerse: reward pool too low"
        );

        _register(msg.sender);

        missionCompleted[msg.sender][missionId] = true;
        lockedReward[msg.sender][missionId] = mission.reward;
        totalPendingRewards += mission.reward;

        Player storage player = players[msg.sender];
        player.points += mission.points;
        player.missionsCompleted += 1;

        emit MissionCompleted(msg.sender, missionId, mission.reward, mission.points);
    }

    function claimReward(uint256 missionId) external nonReentrant missionExists(missionId) {
        require(missionCompleted[msg.sender][missionId], "MarvelVerse: complete the mission first");
        require(!rewardClaimed[msg.sender][missionId], "MarvelVerse: reward already claimed");

        uint256 amount = lockedReward[msg.sender][missionId];

        rewardClaimed[msg.sender][missionId] = true;
        lockedReward[msg.sender][missionId] = 0;
        totalPendingRewards -= amount;
        totalRewardsPaid += amount;
        players[msg.sender].rewardsEarned += amount;

        mvtToken.safeTransfer(msg.sender, amount);

        emit RewardClaimed(msg.sender, missionId, amount);
    }

    function mintHero(uint256 heroTypeId) external nonReentrant returns (uint256 tokenId) {
        uint256 price = heroNFT.heroPrice(heroTypeId);
        require(mvtToken.balanceOf(msg.sender) >= price, "MarvelVerse: insufficient MVT balance");
        require(mvtToken.allowance(msg.sender, address(this)) >= price, "MarvelVerse: approve MVT first");

        mvtToken.safeTransferFrom(msg.sender, address(this), price);

        _register(msg.sender);
        Player storage player = players[msg.sender];
        player.heroesMinted += 1;
        player.points += HERO_MINT_POINTS;

        tokenId = heroNFT.mintHero(msg.sender, heroTypeId);

        emit HeroMinted(msg.sender, tokenId, heroTypeId, price);
    }

    function addMission(
        string calldata name,
        string calldata description,
        uint8 difficulty,
        uint256 reward,
        uint256 points
    ) external onlyOwner {
        _addMission(name, description, difficulty, reward, points);
    }

    function updateMission(uint256 missionId, uint256 reward, uint256 points, bool active)
        external
        onlyOwner
        missionExists(missionId)
    {
        require(reward > 0, "MarvelVerse: reward must be > 0");
        Mission storage mission = _missions[missionId];
        mission.reward = reward;
        mission.points = points;
        mission.active = active;
        emit MissionUpdated(missionId, reward, points, active);
    }

    function fundRewards(uint256 amount) external onlyOwner {
        require(amount > 0, "MarvelVerse: amount must be > 0");
        mvtToken.safeTransferFrom(msg.sender, address(this), amount);
        emit RewardsFunded(msg.sender, amount);
    }

    function withdrawSurplus(address to, uint256 amount) external onlyOwner nonReentrant {
        require(to != address(0), "MarvelVerse: invalid address");
        require(amount > 0, "MarvelVerse: amount must be > 0");
        require(rewardPoolBalance() - totalPendingRewards >= amount, "MarvelVerse: amount exceeds surplus");
        mvtToken.safeTransfer(to, amount);
        emit SurplusWithdrawn(to, amount);
    }

    function tokenBalanceOf(address account) external view returns (uint256) {
        return mvtToken.balanceOf(account);
    }

    function rewardPoolBalance() public view returns (uint256) {
        return mvtToken.balanceOf(address(this));
    }

    function missionCount() external view returns (uint256) {
        return _missions.length;
    }

    function getMission(uint256 missionId) external view missionExists(missionId) returns (Mission memory) {
        return _missions[missionId];
    }

    function getAllMissions() external view returns (Mission[] memory) {
        return _missions;
    }

    function getUserMissionStatus(address user)
        external
        view
        returns (bool[] memory completed, bool[] memory claimed)
    {
        uint256 count = _missions.length;
        completed = new bool[](count);
        claimed = new bool[](count);
        for (uint256 i = 0; i < count; i++) {
            completed[i] = missionCompleted[user][i];
            claimed[i] = rewardClaimed[user][i];
        }
    }

    function getPlayer(address user) external view returns (Player memory) {
        return players[user];
    }

    function getPlayerCount() external view returns (uint256) {
        return _playerList.length;
    }

    function getLeaderboard() external view returns (LeaderboardEntry[] memory entries) {
        uint256 count = _playerList.length;
        entries = new LeaderboardEntry[](count);
        for (uint256 i = 0; i < count; i++) {
            address wallet = _playerList[i];
            Player storage p = players[wallet];
            entries[i] = LeaderboardEntry(wallet, p.points, p.missionsCompleted, p.rewardsEarned, p.heroesMinted);
        }
    }

    function _addMission(
        string memory name,
        string memory description,
        uint8 difficulty,
        uint256 reward,
        uint256 points
    ) internal {
        require(bytes(name).length > 0, "MarvelVerse: empty name");
        require(difficulty >= 1 && difficulty <= 4, "MarvelVerse: invalid difficulty");
        require(reward > 0, "MarvelVerse: reward must be > 0");
        _missions.push(Mission(name, description, difficulty, reward, points, true));
        emit MissionAdded(_missions.length - 1, name, reward, points);
    }

    function _register(address user) internal {
        if (!players[user].registered) {
            players[user].registered = true;
            _playerList.push(user);
            emit PlayerRegistered(user);
        }
    }
}
